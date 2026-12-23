/** Works one real denial from a folder on this machine. Writes files for a person to review; never sends anything anywhere but the model. */
import { execFile } from 'node:child_process';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { promisify } from 'node:util';
import { RemittanceError, daysLeft, parseRemittance } from '../core/index.ts';
import type { CaseFile, Claim, Doc, DocKind } from '../core/types.ts';
import type { ModelDriver } from './drivers/driver.ts';
import { renderPage, summaryText } from './letter.ts';
import { runAgent, type AgentResult } from './run.ts';
import { compile } from './schema.ts';

/** Something the operator can fix. Shown without a stack trace. */
export class UsageError extends Error {}

export interface WorkOptions {
  folder: string;
  confirmed: boolean;
  driver: ModelDriver;
  model: string;
  budgetUsd: number;
  timeoutMs: number;
  claimId?: string | undefined;
  payer?: string | undefined;
  deniedOn?: string | undefined;
  submittedOn?: string | undefined;
  disputeBy?: string | undefined;
  today?: string | undefined;
  log: (line: string) => void;
  signal?: AbortSignal;
}

const REFUSAL = `Stopped before reading anything. The documents in this folder would be sent to an AI model provider.
Overturn is not a HIPAA-compliant service. Run it only if one of these is true, and say which:
  --confirm-no-patient-data   nothing in the folder can identify a patient (names, dates of birth, member ids and so on are removed)
  --baa-in-place              your clinic has a business associate agreement that covers this model provider and this use`;

const MAX_DOCUMENT_CHARS = 200_000;
const MAX_TOTAL_CHARS = 1_000_000;
const OUTPUT = ['decision.json', 'summary.txt', 'letter.html', 'corrected-claim.html', 'request.html'];

const str = { type: 'string' };
const cents = { type: 'integer' };
const adjustments = {
  type: 'array',
  items: { type: 'object', required: ['group', 'carc', 'amount'], properties: { group: str, carc: str, amount: cents } },
};
const validClaim = compile({
  type: 'object', required: ['id', 'patient', 'lines'],
  properties: {
    id: { type: 'string', minLength: 1 }, payer: str, provider: str, submittedOn: str, adjustments,
    patient: { type: 'object', required: ['name'], properties: { name: str, dob: str, memberId: str } },
    lines: {
      type: 'array', minItems: 1,
      items: {
        type: 'object', required: ['line', 'date', 'cpt', 'units', 'billed', 'paid', 'adjustments'],
        properties: { line: { type: 'integer' }, date: str, cpt: str, modifiers: { type: 'array', items: str }, units: { type: 'number' }, billed: cents, paid: cents, adjustments, remarks: { type: 'array', items: str } },
      },
    },
  },
});

function isoDate(value: string, name: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) !== value) throw new UsageError(`${name} must be a real date written YYYY-MM-DD, not "${value}".`);
  return value;
}

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

type Dates = { deniedOn?: string; disputeBy?: string };

async function readClaims(folder: string, names: string[]): Promise<{ claims: Claim[] } & Dates> {
  if (names.includes('claim.json')) {
    let value: unknown;
    try {
      value = JSON.parse(await readFile(join(folder, 'claim.json'), 'utf8'));
    } catch (error) {
      throw new UsageError(`claim.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const outer = (value ?? {}) as { claim?: unknown } & Dates;
    const claim = outer.claim ?? value;
    const result = validClaim(claim);
    if (!result.valid) throw new UsageError(`claim.json does not have the right shape: ${result.errorMessage}. Amounts are whole cents. See --help.`);
    const c = claim as Claim;
    const full: Claim = {
      ...c, payer: c.payer ?? '', provider: c.provider ?? '', submittedOn: c.submittedOn ?? '',
      patient: { name: c.patient.name, dob: c.patient.dob ?? '', memberId: c.patient.memberId ?? '' },
      lines: c.lines.map((l) => ({ ...l, modifiers: l.modifiers ?? [], remarks: l.remarks ?? [] })),
    };
    const { deniedOn, disputeBy } = outer;
    return { claims: [full], ...(typeof deniedOn === 'string' ? { deniedOn } : {}), ...(typeof disputeBy === 'string' ? { disputeBy } : {}) };
  }
  if (names.includes('remittance.835')) {
    try {
      // parseRemittance leaves out reversals (status 22): they only undo an earlier payment.
      return { claims: parseRemittance(await readFile(join(folder, 'remittance.835'), 'utf8')) };
    } catch (error) {
      if (error instanceof RemittanceError) throw new UsageError(`remittance.835: ${error.message}`);
      throw error;
    }
  }
  throw new UsageError(`${folder} has no remittance.835 or claim.json. Put one of them there; see --help.`);
}

function pickClaim(claims: Claim[], id: string | undefined): Claim {
  const known = `Claims in this remittance: ${claims.map((c) => c.id).join(', ')}.`;
  if (id) {
    const claim = claims.find((c) => c.id === id);
    if (!claim) throw new UsageError(`No claim "${id}". ${known}`);
    return claim;
  }
  if (claims.length !== 1) throw new UsageError(`Say which claim to work with --claim. ${known}`);
  return claims[0]!;
}

const KINDS: [RegExp, DocKind][] = [
  [/denial|eob\b|determination/, 'denial_letter'], [/progress|re-?eval/, 'progress_report'], [/\bplan\b|\bpoc\b|certification/, 'plan_of_care'], [/eval/, 'evaluation'],
  [/policy|manual|guideline|contract/, 'payer_policy'], [/authoriz|authoris|\bauth\b/, 'authorization'], [/referral|prescription|\border\b/, 'referral'],
  [/submission|clearinghouse|acceptance|\b277|\b999/, 'submission_report'], [/billing|biller|email/, 'billing_note'], [/note|visit|daily|soap/, 'daily_note'],
];

async function pdfText(path: string): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)('pdftotext', ['-layout', '-enc', 'UTF-8', path, '-'], { maxBuffer: 20_000_000, timeout: 60_000 });
    return stdout.replaceAll('\f', '\n');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new UsageError(`Reading ${basename(path)} needs the free program pdftotext, which is not installed. Install Poppler (Mac: brew install poppler, Ubuntu: apt install poppler-utils), or save the text of the PDF as a .txt file and remove the PDF from the folder.`);
    }
    throw new UsageError(`pdftotext could not read ${basename(path)}. Save its text as a .txt file instead.`);
  }
}

async function readDocuments(folder: string, names: string[], log: (line: string) => void): Promise<Doc[]> {
  const docs: Doc[] = [];
  const skipped: string[] = [];
  let total = 0;
  for (const name of names) {
    const type = extname(name).toLowerCase();
    if (name === 'claim.json' || name === 'remittance.835') continue;
    if (!['.txt', '.md', '.pdf'].includes(type)) { skipped.push(name); continue; }
    const path = join(folder, name);
    const text = (type === '.pdf' ? await pdfText(path) : await readFile(path, 'utf8')).replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').trim();
    if (!text) throw new UsageError(`${name} has no text in it. A scanned page has to be typed out or run through text recognition first.`);
    if (text.length > MAX_DOCUMENT_CHARS) throw new UsageError(`${name} is too long (${text.length} characters, limit ${MAX_DOCUMENT_CHARS}). Keep only the pages that matter.`);
    total += text.length;
    const stem = name.slice(0, -type.length);
    const words = stem.toLowerCase().replace(/[_.]+/g, ' ');
    const date = /\d{4}-\d{2}-\d{2}/.exec(stem)?.[0] ?? '';
    const title = stem.replace(/\d{4}-\d{2}-\d{2}/, '').replace(/[_\s-]+/g, ' ').trim() || stem;
    docs.push({ id: name, kind: KINDS.find(([pattern]) => pattern.test(words))?.[1] ?? 'billing_note', title, date, text });
  }
  if (skipped.length) log(`Not read, because only .txt, .md and .pdf are supported: ${skipped.join(', ')}`);
  if (!docs.length) throw new UsageError('There are no documents to work from. Add the denial, the notes and the payer policy as .txt, .md or .pdf files.');
  if (total > MAX_TOTAL_CHARS) throw new UsageError(`The documents are too long together (${total} characters, limit ${MAX_TOTAL_CHARS}).`);
  return docs;
}

export async function loadFolder(options: Omit<WorkOptions, 'driver' | 'model' | 'budgetUsd' | 'timeoutMs' | 'confirmed'>): Promise<CaseFile> {
  const entries = await readdir(options.folder, { withFileTypes: true }).catch(() => { throw new UsageError(`Cannot open the folder ${options.folder}.`); });
  const names = entries.filter((entry) => entry.isFile() && !entry.name.startsWith('.')).map((entry) => entry.name).sort();
  const source = await readClaims(options.folder, names);
  const claim = { ...pickClaim(source.claims, options.claimId) };
  claim.payer = options.payer ?? claim.payer;
  claim.submittedOn = options.submittedOn ? isoDate(options.submittedOn, '--submitted-on') : claim.submittedOn;
  const deniedOn = options.deniedOn ?? source.deniedOn;
  const disputeBy = options.disputeBy ?? source.disputeBy;
  const missing = [
    ...(claim.payer ? [] : ['  --payer "Name"            who denied the claim']),
    ...(deniedOn ? [] : ['  --denied-on YYYY-MM-DD    the date on the denial or remittance']),
    ...(disputeBy ? [] : ['  --dispute-by YYYY-MM-DD   the last day to dispute, from the denial letter or the payer\'s rules']),
  ];
  if (!deniedOn || !disputeBy || missing.length) throw new UsageError(`Some facts are not in the folder. Add:\n${missing.join('\n')}`);
  return {
    id: claim.id, title: `Claim ${claim.id}`, claim, deniedOn: isoDate(deniedOn, 'The denial date'), disputeBy: isoDate(disputeBy, 'The dispute deadline'),
    today: options.today ? isoDate(options.today, '--today') : localToday(), docs: await readDocuments(options.folder, names, options.log),
  };
}

export async function work(options: WorkOptions): Promise<AgentResult> {
  if (!options.confirmed) throw new UsageError(REFUSAL);
  const file = await loadFolder(options);
  options.log(`Working claim ${file.claim.id} with ${file.docs.length} document(s), using ${options.model}. This usually takes a few minutes.`);
  const result = await runAgent(file, options);
  const { decision, check } = result;
  if (!decision || !check) throw new UsageError(`No decision was reached: ${result.failure}. Nothing was written. Cost: $${result.usage.costUsd.toFixed(2)}.`);

  const out = join(options.folder, 'overturn');
  await mkdir(out, { recursive: true });
  // An earlier run may have chosen another path; its letter must not be mistaken for this one's.
  await Promise.all(OUTPUT.map((name) => rm(join(out, name), { force: true })));
  const page = renderPage(file, decision, check);
  const summary = summaryText(file, decision, check, daysLeft(file));
  await writeFile(join(out, 'decision.json'), `${JSON.stringify({ claimId: file.claim.id, workedOn: file.today, decision, check, usage: result.usage }, null, 2)}\n`);
  await writeFile(join(out, 'summary.txt'), summary);
  if (page) await writeFile(join(out, page.name), page.html);
  options.log(`\n${summary}\nWritten to ${out}: decision.json, summary.txt${page ? `, ${page.name}` : ''}. Model cost $${result.usage.costUsd.toFixed(2)}.`);
  return result;
}
