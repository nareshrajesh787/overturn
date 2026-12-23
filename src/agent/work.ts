/** Works one real denial from a folder on this machine. Writes files for a person to review; never sends anything anywhere but the model. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, lstat, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { promisify } from 'node:util';
import { RemittanceError, daysLeft, money, parseRemittance } from '../core/index.ts';
import type { CaseFile, Claim, Doc, DocKind } from '../core/types.ts';
import type { ModelDriver } from './drivers/driver.ts';
import { renderPage, summaryText } from './letter.ts';
import { runAgent, type AgentResult } from './run.ts';
import { compile } from './schema.ts';
import { printable } from './terminal.ts';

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
  /** Tells apart claims that share an id. */
  serviceDate?: string | undefined;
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
const OUTPUT_FOLDER = 'overturn';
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
    id: { type: 'string', minLength: 1 }, payer: str, provider: str, submittedOn: str, adjustments, remarks: { type: 'array', items: str },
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

const isRealDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;

function isoDate(value: string, name: string): string {
  if (!isRealDate(value)) throw new UsageError(`${name} must be a real date written YYYY-MM-DD, not "${value}".`);
  return value;
}

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Reads a file as text or says why it cannot be: a guessed character could change a measurement. */
async function readText(folder: string, name: string): Promise<string> {
  try {
    return noNulls(new TextDecoder('utf-8', { fatal: true }).decode(await readFile(join(folder, name))), name);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    throw new UsageError(`${name} is not UTF-8 text, so some characters would be misread. Open it in a text editor, save it again with the encoding set to UTF-8, and check signs such as the degree sign.`);
  }
}

function noNulls(text: string, name: string): string {
  if (text.includes('\0')) throw new UsageError(`${name} is not a plain text file (it contains NUL bytes). Save its text as a UTF-8 .txt file instead.`);
  return text;
}

type Dates = { deniedOn?: string; disputeBy?: string };

async function readClaims(folder: string, names: string[]): Promise<{ claims: Claim[] } & Dates> {
  if (names.includes('claim.json')) {
    let value: unknown;
    try {
      value = JSON.parse(await readText(folder, 'claim.json'));
    } catch (error) {
      if (error instanceof UsageError) throw error;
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
      return { claims: parseRemittance(await readText(folder, 'remittance.835')) };
    } catch (error) {
      if (error instanceof RemittanceError) throw new UsageError(`remittance.835: ${error.message}`);
      throw error;
    }
  }
  throw new UsageError(`${folder} has no remittance.835 or claim.json. Put one of them there; see --help.`);
}

/** `key` names the claim's output folder; it includes the service date only when the id alone is not enough. */
function pickClaim(claims: Claim[], id: string | undefined, serviceDate: string | undefined): { claim: Claim; key: string } {
  const describe = (claim: Claim) => {
    const dates = [...new Set(claim.lines.map((l) => l.date))].filter(Boolean).join(' and ') || 'date not given';
    return `  ${claim.id}, service ${dates}, billed ${money(claim.lines.length ? claim.lines.reduce((sum, l) => sum + l.billed, 0) : claim.charged ?? 0)}`;
  };
  const named = id === undefined ? claims : claims.filter((c) => c.id === id);
  if (!named.length) throw new UsageError(`No claim "${id}". Claims here:\n${claims.map(describe).join('\n')}`);
  const matching = serviceDate === undefined ? named : named.filter((c) => c.lines.some((l) => l.date === serviceDate));
  if (!matching.length) throw new UsageError(`No claim with a service on ${serviceDate}. Claims here:\n${named.map(describe).join('\n')}`);
  const [claim] = matching;
  if (matching.length > 1 || !claim) {
    const sameId = new Set(matching.map((c) => c.id)).size === 1;
    const how = !sameId ? 'Say which claim to work with --claim.' : serviceDate === undefined
      ? 'More than one claim has this id. Say which with --service-date YYYY-MM-DD.' : 'These cannot be told apart by id and service date. Describe the one to work in a claim.json instead.';
    throw new UsageError(`${how}\n${matching.map(describe).join('\n')}`);
  }
  const shared = claims.filter((c) => c.id === claim.id).length > 1;
  return { claim, key: shared ? `${claim.id} ${serviceDate}` : claim.id };
}

const KINDS: [RegExp, DocKind][] = [
  [/denial|eob\b|determination/, 'denial_letter'], [/progress|re-?eval/, 'progress_report'], [/\bplan\b|\bpoc\b|certification/, 'plan_of_care'], [/eval/, 'evaluation'],
  [/policy|manual|guideline|contract/, 'payer_policy'], [/authoriz|authoris|\bauth\b/, 'authorization'], [/referral|prescription|\border\b/, 'referral'],
  [/submission|clearinghouse|acceptance|\b277|\b999/, 'submission_report'], [/billing|biller|email/, 'billing_note'], [/note|visit|daily|soap/, 'daily_note'],
];

async function pdfText(path: string): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)('pdftotext', ['-layout', '-enc', 'UTF-8', path, '-'], { maxBuffer: 20_000_000, timeout: 60_000 });
    return noNulls(stdout.replaceAll('\f', '\n'), basename(path));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new UsageError(`Reading ${basename(path)} needs the free program pdftotext, which is not installed. Install Poppler (Mac: brew install poppler, Ubuntu: apt install poppler-utils), or save the text of the PDF as a .txt file and remove the PDF from the folder.`);
    }
    throw new UsageError(`pdftotext could not read ${basename(path)}. Save its text as a .txt file instead.`);
  }
}

const isDocument = (name: string) => ['.txt', '.md', '.pdf'].includes(extname(name).toLowerCase());
const isClaimFile = (name: string) => name === 'claim.json' || name === 'remittance.835';

async function readDocuments(folder: string, names: string[]): Promise<Doc[]> {
  const docs: Doc[] = [];
  let total = 0;
  for (const name of names) {
    const type = extname(name).toLowerCase();
    const text = (type === '.pdf' ? await pdfText(join(folder, name)) : await readText(folder, name)).replaceAll('\r\n', '\n').trim();
    if (!text) throw new UsageError(`${name} has no text in it. A scanned page has to be typed out or run through text recognition first.`);
    if (text.length > MAX_DOCUMENT_CHARS) throw new UsageError(`${name} is too long (${text.length} characters, limit ${MAX_DOCUMENT_CHARS}). Keep only the pages that matter.`);
    total += text.length;
    const stem = name.slice(0, -type.length);
    const words = stem.toLowerCase().replace(/[_.]+/g, ' ');
    const date = stem.match(/\d{4}-\d{2}-\d{2}/g)?.find(isRealDate) ?? '';
    const title = stem.replace(date, '').replace(/[_\s-]+/g, ' ').trim() || stem;
    docs.push({ id: name, kind: KINDS.find(([pattern]) => pattern.test(words))?.[1] ?? 'billing_note', title, date, text });
  }
  if (!docs.length) throw new UsageError('There are no documents to work from. Add the denial, the notes and the payer policy as .txt, .md or .pdf files.');
  if (total > MAX_TOTAL_CHARS) throw new UsageError(`The documents are too long together (${total} characters, limit ${MAX_TOTAL_CHARS}).`);
  return docs;
}

type FolderOptions = Omit<WorkOptions, 'driver' | 'model' | 'budgetUsd' | 'timeoutMs' | 'confirmed'>;

/** The case in a folder, with everything about it validated. */
export async function loadFolder(options: FolderOptions): Promise<CaseFile> {
  return (await readFolder(options)).file;
}

async function readFolder(options: FolderOptions): Promise<{ file: CaseFile; key: string }> {
  const entries = (await readdir(options.folder, { withFileTypes: true }).catch(() => { throw new UsageError(`Cannot open the folder ${options.folder}.`); }))
    .filter((entry) => entry.name !== OUTPUT_FOLDER && entry.name !== '.DS_Store').sort((a, b) => (a.name < b.name ? -1 : 1));
  const usable = (entry: (typeof entries)[number]) => entry.isFile() && !entry.name.startsWith('.') && (isClaimFile(entry.name) || isDocument(entry.name));
  const names = entries.filter(usable).map((entry) => entry.name);
  const skipped = entries.filter((entry) => !usable(entry)).map((entry) => {
    const why = entry.isSymbolicLink() ? 'a link; copy the file itself here' : entry.isDirectory() ? 'a subfolder; move its files up' : entry.name.startsWith('.') ? 'a hidden file' : 'not .txt, .md or .pdf';
    return `  ${entry.name} (${why})`;
  });
  if (skipped.length) options.log(`NOT read, so the agent will not see:\n${skipped.join('\n')}`);

  const source = await readClaims(options.folder, names);
  const picked = pickClaim(source.claims, options.claimId, options.serviceDate && isoDate(options.serviceDate, '--service-date'));
  const claim = { ...picked.claim, payer: options.payer ?? picked.claim.payer, submittedOn: options.submittedOn ?? picked.claim.submittedOn };
  const deniedOn = options.deniedOn ?? source.deniedOn;
  const disputeBy = options.disputeBy ?? source.disputeBy;
  const missing = [
    ...(claim.payer ? [] : ['  --payer "Name"            who denied the claim']),
    ...(deniedOn ? [] : ['  --denied-on YYYY-MM-DD    the date on the denial or remittance']),
    ...(disputeBy ? [] : ['  --dispute-by YYYY-MM-DD   the last day to dispute, from the denial letter or the payer\'s rules']),
  ];
  if (!deniedOn || !disputeBy || missing.length) throw new UsageError(`Some facts are not in the folder. Add:\n${missing.join('\n')}`);
  const today = options.today ? isoDate(options.today, '--today') : localToday();
  checkDates(claim, isoDate(deniedOn, 'The denial date'), isoDate(disputeBy, 'The dispute deadline'), today);
  return { key: picked.key, file: { id: claim.id, title: `Claim ${claim.id}`, claim, deniedOn, disputeBy, today, docs: await readDocuments(options.folder, names.filter((name) => !isClaimFile(name))) } };
}

/** A wrong date would make a wrong deadline or a wrong letter, so nonsense is refused rather than passed on. */
function checkDates(claim: Claim, deniedOn: string, disputeBy: string, today: string): void {
  if (deniedOn > today) throw new UsageError(`The denial date ${deniedOn} is after today, ${today}.`);
  if (disputeBy < deniedOn) throw new UsageError(`The dispute deadline ${disputeBy} is before the denial, ${deniedOn}.`);
  if (claim.patient.dob) isoDate(claim.patient.dob, 'The date of birth');
  if (claim.submittedOn && isoDate(claim.submittedOn, 'The date the claim was submitted') > deniedOn) throw new UsageError(`The claim was submitted on ${claim.submittedOn}, after the denial on ${deniedOn}.`);
  for (const line of claim.lines) {
    if (isoDate(line.date, `The service date of line ${line.line}`) > deniedOn) throw new UsageError(`Line ${line.line} has a service on ${line.date}, after the denial on ${deniedOn}.`);
  }
}

/** Makes sure `path` is a real directory of ours. A link here could send patient information somewhere else. */
async function ownDirectory(path: string): Promise<void> {
  const found = await lstat(path).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return null; throw error; });
  if (found && !found.isDirectory()) throw new UsageError(`${path} exists but is not a folder (it may be a link). Move it away and run again: Overturn writes its results there.`);
  if (!found) await mkdir(path, { mode: 0o700 });
  await chmod(path, 0o700);
}

/** Different claims never share a folder: the hash separates ids that look the same once made safe for a file name. */
function outputFolder(key: string): string {
  return `${key.replace(/[^A-Za-z0-9-]+/g, '_').slice(0, 60)}-${createHash('sha256').update(key).digest('hex').slice(0, 8)}`;
}

export async function work(input: WorkOptions): Promise<AgentResult> {
  const options = { ...input, log: (line: string) => input.log(printable(line)) };
  if (!options.confirmed) throw new UsageError(REFUSAL);
  const { file, key } = await readFolder(options);
  const parent = join(options.folder, OUTPUT_FOLDER);
  const out = join(parent, outputFolder(key));
  const ready = async () => { await ownDirectory(parent); await ownDirectory(out); };
  // Before the model runs, so that a problem costs nothing and an old letter cannot be mistaken for the result of this run.
  await ready();
  await Promise.all(OUTPUT.map((name) => rm(join(out, name), { force: true })));

  options.log(`Working claim ${file.claim.id} with ${file.docs.length} document(s), using ${options.model}. This usually takes a few minutes.`);
  const result = await runAgent(file, options);
  const { decision, check } = result;
  if (!decision || !check) throw new UsageError(`No decision was reached: ${result.failure}. Nothing was written. Cost: $${result.usage.costUsd.toFixed(2)}.`);

  const page = renderPage(file, decision, check);
  const summary = printable(summaryText(file, decision, check, daysLeft(file)));
  await ready();
  const write = (name: string, text: string) => writeFile(join(out, name), text, { mode: 0o600, flag: 'wx' });
  await write('decision.json', `${JSON.stringify({ claimId: file.claim.id, workedOn: file.today, decision, check, usage: result.usage }, null, 2)}\n`);
  await write('summary.txt', summary);
  if (page) await write(page.name, page.html);
  options.log(`\n${summary}\nWritten to ${out}: decision.json, summary.txt${page ? `, ${page.name}` : ''}. Model cost $${result.usage.costUsd.toFixed(2)}.`);
  return result;
}
