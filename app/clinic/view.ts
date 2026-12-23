/** View logic that would mislead a biller if it were wrong. Pure, so it can be tested without a browser. */
import { quoteIn } from '../../src/core/check.ts';
import { denialText, RARC } from '../../src/core/rules.ts';
import type {
  AgentStep, CaseFile, CheckProblem, Claim, Decision, Doc, Path, PayerDecision, Run, Statement,
} from '../../src/core/types.ts';

/* Finding quotes ------------------------------------------------------------------------------------------------ */

export interface Range { start: number; end: number }

/** The same straightening the fact checker applies (core/facts.ts), remembering where each character came from. */
function straighten(text: string): { text: string; from: number[] } {
  let out = '';
  const from: number[] = [];
  let space = -1;
  for (let i = 0; i < text.length; i++) {
    const plain = text[i]!.normalize('NFKC').replace(/\p{Cf}/gu, '')
      .replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-');
    for (const ch of plain) {
      if (/\s/.test(ch)) {
        if (out) space = i;
        continue;
      }
      if (space >= 0) {
        out += ' ';
        from.push(space);
        space = -1;
      }
      out += ch;
      for (let k = 0; k < ch.length; k++) from.push(i);
    }
  }
  return { text: out, from };
}

/**
 * Where a quote sits in a document. Line breaks and spacing may differ; the words may not. The checker decides whether a
 * match counts, so "12 deg" is never shown as found inside "112 deg".
 */
export function findQuote(text: string, quote: string): Range | null {
  const doc = straighten(text);
  const wanted = straighten(quote).text;
  if (!wanted) return null;
  for (let at = doc.text.indexOf(wanted); at >= 0; at = doc.text.indexOf(wanted, at + 1)) {
    const around = doc.text.slice(Math.max(0, at - 2), at + wanted.length + 2);
    if (quoteIn({ id: '', kind: 'daily_note', title: '', date: '', text: around }, quote)) {
      return { start: doc.from[at]!, end: doc.from[at + wanted.length - 1]! + 1 };
    }
  }
  return null;
}

export interface Piece<T> { text: string; marks: T[] }

/** Splits text at every mark's edges, so overlapping quotes can each be shown and selected. */
export function pieces<T>(text: string, marks: (Range & { value: T })[]): Piece<T>[] {
  const edges = [...new Set([0, text.length, ...marks.flatMap((m) => [m.start, m.end])])]
    .filter((n) => n >= 0 && n <= text.length)
    .sort((a, b) => a - b);
  const out: Piece<T>[] = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const start = edges[i]!;
    const end = edges[i + 1]!;
    out.push({ text: text.slice(start, end), marks: marks.filter((m) => m.start <= start && m.end >= end).map((m) => m.value) });
  }
  return out;
}

export interface Block extends Range { kind: 'prose' | 'table' }

const SOFT_WRAP = 80;
/** A line that opens something new: "O:", "2.", "9:19-9:34", a procedure code, a date, a list dash. */
const OPENS = /^\s*(?:[A-Z][\w /&-]{0,24}:|\d{1,2}[.):/]|[0-9A-Z]\d{4}\b|[a-z]\)|[-*])/;
const isTable = (line: string) => /\S {3,}\S/.test(line);

/**
 * Chart text is typed at a fixed width. Columns must stay as typed; long lines of prose may flow to fit the screen.
 * Returns ranges only: the characters shown always come from the document itself.
 */
export function layout(text: string): Block[] {
  const out: Block[] = [];
  let flows = false;
  let start = 0;
  for (const line of text.split('\n')) {
    const end = start + line.length;
    const kind = isTable(line) ? 'table' : 'prose';
    const last = out.at(-1);
    const joins = last && last.kind === kind && (kind === 'table' || (flows && line.trim() !== '' && !OPENS.test(line)));
    if (joins) last.end = end;
    else out.push({ kind, start, end });
    flows = kind === 'prose' && line.length >= SOFT_WRAP;
    start = end + 1;
  }
  return out;
}

/** The marks that touch a block, cut to its edges. */
export const within = <T>(marks: (Range & { value: T })[], block: Range): (Range & { value: T })[] =>
  marks.filter((m) => m.start < block.end && m.end > block.start)
    .map((m) => ({ value: m.value, start: Math.max(m.start, block.start) - block.start, end: Math.min(m.end, block.end) - block.start }));

/* Statements and their proof ------------------------------------------------------------------------------------- */

/** A statement on screen, addressed the way the checker addresses it, e.g. "letter.paragraphs[2]". */
export interface Placed { where: string; statement: Statement }

export function statementsOf(d: Decision): Placed[] {
  const letter = (d.letter?.paragraphs ?? []).map((statement, i) => ({ where: `letter.paragraphs[${i}]`, statement }));
  const changes = (d.changes ?? []).map((c, i) => ({ where: `changes[${i}].reason`, statement: c.reason }));
  const reasoning = d.reasoning.map((statement, i) => ({ where: `reasoning[${i}]`, statement }));
  return [...letter, ...changes, ...reasoning];
}

export function withStatementText(d: Decision, where: string, text: string): Decision {
  const swap = (s: Statement, here: string): Statement => (here === where ? { ...s, text } : s);
  return {
    ...d,
    reasoning: d.reasoning.map((s, i) => swap(s, `reasoning[${i}]`)),
    ...(d.letter && { letter: { ...d.letter, paragraphs: d.letter.paragraphs.map((s, i) => swap(s, `letter.paragraphs[${i}]`)) } }),
    ...(d.changes && { changes: d.changes.map((c, i) => ({ ...c, reason: swap(c.reason, `changes[${i}].reason`) })) }),
  };
}

export interface Proof { n: number; docId: string; quote: string; usedBy: string[] }

/** Numbers each distinct quote once, in reading order. The screen and the printed appendix share these numbers. */
export function numberProofs(placed: Placed[]): Proof[] {
  const seen = new Map<string, Proof>();
  for (const { where, statement } of placed) {
    for (const c of statement.citations) {
      const key = `${c.docId}\n${straighten(c.quote).text}`;
      const proof = seen.get(key) ?? { n: seen.size + 1, docId: c.docId, quote: c.quote, usedBy: [] };
      if (!proof.usedBy.includes(where)) proof.usedBy.push(where);
      seen.set(key, proof);
    }
  }
  return [...seen.values()];
}

/** True when a problem belongs to this statement, including problems reported on one of its citations. */
export function isAbout(problem: CheckProblem, where: string): boolean {
  if (problem.where === where) return true;
  const parent = where.replace(/\.reason$/, '');
  return problem.where.startsWith(`${where}.`) || problem.where.startsWith(`${where}[`) || problem.where === parent;
}

/** The words in a sentence that the checker could not find in its proof, so they can be marked where they stand. */
export function flagged(text: string, problems: CheckProblem[]): Range[] {
  const out: Range[] = [];
  for (const p of problems) {
    const named = p.kind === 'unsupported_number' ? /^"(.+?)" is not/.exec(p.message)?.[1] : undefined;
    if (!named) continue;
    // In "87 to 112 degrees" the checker names "87 degrees", which is not written that way; mark the figure itself.
    const raw = text.includes(named) ? named : named.replace(/ [a-z]+$/, '');
    for (let at = text.indexOf(raw); at >= 0; at = text.indexOf(raw, at + 1)) {
      const partOfLonger = /\w/.test(text[at - 1] ?? '') || /\w/.test(text[at + raw.length] ?? '');
      if (!partOfLonger) out.push({ start: at, end: at + raw.length });
    }
  }
  return out;
}

/**
 * The demonstration edit: turns the first plain number around, so 42 becomes 24. Failing that, swaps the last two digits
 * of the last figure, such as a claim number or an amount. `measured` accepts only a measurement, the edit that matters most.
 */
export function tamper(text: string, measured = false): string | null {
  const swap = (at: number) => text.slice(0, at) + text[at + 1] + text[at] + text.slice(at + 2);
  for (const m of text.matchAll(/(?<![\w/.,$-])(\d)(\d)(?=\s+(?:timed\s+)?(?:deg|min|sec|feet|percent|visits|reps))/g)) if (m[1] !== m[2] && m[2] !== '0') return swap(m.index);
  if (measured) return null;
  for (const m of text.matchAll(/(?<![\w/.,$-])(\d)(\d)(?![\w/,-]|\.\d)/g)) if (m[1] !== m[2] && m[2] !== '0') return swap(m.index);
  const last = [...text.matchAll(/\d{2,}/g)].findLast((m) => m[0].at(-1) !== m[0].at(-2));
  return last ? swap(last.index + last[0].length - 2) : null;
}

/** The figure two versions of a sentence first disagree on, as the original has it. */
export function changedFigure(original: string, edited: string): string | null {
  let at = 0;
  while (at < original.length && original[at] === edited[at]) at++;
  return [...original.matchAll(/\d+/g)].find((m) => m.index <= at && at < m.index + m[0].length)?.[0] ?? null;
}

/* Worklist -------------------------------------------------------------------------------------------------------- */

export type Status = 'unworked' | 'review' | 'won' | 'part_won' | 'lost' | 'written_off' | 'waiting';

export const STATUS_TEXT: Record<Status, string> = {
  unworked: 'Not worked yet',
  review: 'Ready for your review',
  won: 'Paid',
  part_won: 'Partly paid',
  lost: 'Not paid',
  written_off: 'Written off',
  waiting: 'Waiting for an answer',
};

export const PATH_TEXT: Record<Path, string> = {
  appeal: 'Appeal',
  corrected_claim: 'Send a corrected claim',
  need_info: 'Ask before sending',
  write_off: 'Write it off',
};

export function statusOf(path: Path | null, payer: PayerDecision | null): Status {
  if (!path) return 'unworked';
  if (!payer) return 'review';
  if (path === 'write_off') return 'written_off';
  if (path === 'need_info') return 'waiting';
  if (payer.result === 'paid') return 'won';
  if (payer.result === 'partly_paid') return 'part_won';
  return 'lost';
}

/** Needs the biller now. */
export const isOpen = (s: Status): boolean => s === 'unworked' || s === 'review';
/** Finished. A claim waiting for an answer is neither: its money and its deadline still count. */
export const isDecided = (s: Status): boolean => !isOpen(s) && s !== 'waiting';

/** The denial reasons on a claim, each once. Contract write-downs and the patient's own share are not denials. */
export function denialReasons(claim: Claim): string {
  const parts = [...claim.lines, { adjustments: claim.adjustments ?? [], remarks: claim.remarks ?? [] }];
  const denied = parts.filter((l) => l.adjustments.some((a) => a.group !== 'PR' && a.carc !== '45' && a.amount > 0));
  const remarks = (denied.length ? denied : parts).flatMap((l) => l.remarks).flatMap((code) => RARC[code] ?? []);
  return [...new Set([...denied.map(denialText), ...remarks])].join('. ') || 'The file gives no reason';
}

/** A payer can refuse a whole claim without listing its lines or giving an amount for them. */
export const wasDenied = (claim: Claim, denied: number): boolean => denied > 0 || claim.status === '4';

export interface Row { id: string; denied: number; days: number; status: Status; recovered: number }

/** Days within which a deadline outranks money. The worklist states this rule on screen. */
export const SOON = 14;

/**
 * Open claims first. Among them, those due within two weeks by date, then the rest by amount, then any past
 * deadline, then claims waiting for an answer, then decided ones. */
export function sortRows<T extends Row>(rows: T[]): T[] {
  const group = (r: T) => (isDecided(r.status) ? 4 : !isOpen(r.status) ? 3 : r.days < 0 ? 2 : r.days <= SOON ? 0 : 1);
  return [...rows].sort((a, b) => {
    const g = group(a) - group(b);
    if (g) return g;
    return (group(a) === 0 ? a.days - b.days : 0) || b.denied - a.denied || a.days - b.days;
  });
}

export function totals(rows: Row[]): { atStake: number; open: number; waiting: number; recovered: number; closed: number } {
  const undecided = rows.filter((r) => !isDecided(r.status));
  const open = undecided.filter((r) => isOpen(r.status)).length;
  return {
    atStake: undecided.reduce((sum, r) => sum + r.denied, 0),
    open,
    waiting: undecided.length - open,
    recovered: rows.reduce((sum, r) => sum + r.recovered, 0),
    closed: rows.length - undecided.length,
  };
}

export function daysText(days: number): string {
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} too late`;
  if (days === 0) return 'Last day is today';
  return `${days} ${days === 1 ? 'day' : 'days'} left`;
}

export function dateText(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${m}/${d.slice(0, 2)}/${y}` : iso;
}

/* Recorded runs --------------------------------------------------------------------------------------------------- */

/** Prefers the published default (haiku, trial 1), then any other real run. The baseline is a comparison, never a default. */
export function pickRun(runs: Run[], caseId: string): Run | null {
  const rank = (r: Run) => (r.decision ? 0 : 100) + (r.strategy === 'haiku' ? 0 : 10) + Math.min(r.trial, 9);
  return runs.filter((r) => r.caseId === caseId && r.strategy !== 'baseline').sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/* The decision moment --------------------------------------------------------------------------------------------- */

export interface Outcome { stamp: string; overturned: boolean; tone: 'paid' | 'denied' | 'plain'; headline: string }

export function outcomeOf(path: Path, payer: PayerDecision, money: (cents: number) => string): Outcome {
  if (path === 'write_off') return { stamp: 'Written off', overturned: false, tone: 'plain', headline: 'You closed this claim.' };
  if (path === 'need_info') return { stamp: 'On hold', overturned: false, tone: 'plain', headline: 'Your question is on its way.' };
  const won = payer.recovered > 0;
  if (won && payer.result === 'paid') return { stamp: 'Paid', overturned: true, tone: 'paid', headline: `Denial overturned. The payer pays ${money(payer.recovered)}.` };
  if (won && payer.result === 'partly_paid') return { stamp: 'Part paid', overturned: true, tone: 'paid', headline: `Partly overturned. The payer pays ${money(payer.recovered)}.` };
  if (payer.result === 'rejected') return { stamp: 'Rejected', overturned: false, tone: 'denied', headline: 'The payer rejected this without paying.' };
  if (payer.result === 'dismissed') return { stamp: 'Dismissed', overturned: false, tone: 'denied', headline: 'The payer dismissed this without reviewing it.' };
  if (payer.result === 'not_submitted') return { stamp: 'Not sent', overturned: false, tone: 'plain', headline: 'Nothing was sent to the payer.' };
  return { stamp: 'Upheld', overturned: false, tone: 'denied', headline: 'The denial stands. The payer pays nothing.' };
}

/** What the approve button does, in the words of the person pressing it. */
export function approveText(d: Decision): string {
  if (d.path === 'appeal') return 'Sign and send the appeal';
  if (d.path === 'corrected_claim') return 'Sign and send the corrected claim';
  if (d.path === 'write_off') return 'Sign and write it off';
  const to = { therapist: 'therapist', physician: 'physician', front_desk: 'front desk' }[d.request?.to ?? 'therapist'];
  return `Sign and ask the ${to}`;
}

/** Why approval is locked, in one sentence, or null when it is open. */
export function lockReason(problems: CheckProblem[], signature: string): string | null {
  if (problems.length === 1) return 'There is 1 problem to fix first.';
  if (problems.length > 1) return `There are ${problems.length} problems to fix first.`;
  if (signature.trim().length < 2) return 'Type your name to sign.';
  return null;
}

/* Documents ------------------------------------------------------------------------------------------------------- */

export const KIND_TEXT: Record<Doc['kind'], string> = {
  denial_letter: 'Denial letter', evaluation: 'Evaluation', plan_of_care: 'Plan of care', daily_note: 'Daily note',
  progress_report: 'Progress report', referral: 'Referral', authorization: 'Authorization',
  submission_report: 'Submission report', payer_policy: 'Payer policy', billing_note: 'Billing note',
};

export const docTitle = (file: CaseFile, id: string): string => file.docs.find((d) => d.id === id)?.title ?? 'a document not on file';

/* How it got here ------------------------------------------------------------------------------------------------- */

export interface StepText { kind: 'look' | 'check' | 'fixed' | 'done'; title: string; detail: string[] }

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One recorded tool call in plain words. An unknown tool is named as it was recorded rather than guessed at. */
export function describeStep(step: AgentStep, file: CaseFile): StepText {
  const { tool, args, ok, output } = step;
  const problems = output.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.replace(/^- [^:]+: /, ''));
  const look = (title: string, detail: string[] = []): StepText => ({ kind: 'look', title, detail: ok ? detail : [output] });
  switch (tool) {
    case 'read_claim': return look('Read the claim and the denial codes');
    case 'list_documents': return look(`Listed the ${count(file.docs.length, 'document')} on file`);
    case 'read_document': return look(`Opened ${docTitle(file, String(args.docId))}`);
    case 'search_documents': {
      const hits = output.split('\n').filter((l) => /, line \d+: /.test(l)).length;
      return look(`Searched every document for "${String(args.text)}"`, [hits ? `Found on ${count(hits, 'line')}` : 'Not found']);
    }
    case 'calculate_units': return look('Worked out the billable units from the minutes', output.split('\n').slice(0, 1));
    case 'check_draft':
      return problems.length
        ? { kind: 'fixed', title: `Checked its draft: ${count(problems.length, 'problem')} to fix`, detail: problems }
        : { kind: 'check', title: ok ? 'Checked its draft: no problems found' : 'Its draft could not be checked', detail: ok ? [] : [output] };
    case 'submit_decision':
      if (ok) return { kind: 'done', title: 'Handed over its recommendation', detail: ['It passed the fact check.'] };
      return { kind: 'fixed', title: 'Its recommendation was sent back by the fact check', detail: problems.length ? problems : [output] };
    default: return look(`Used ${tool}`);
  }
}

/** "claude-haiku-5-5" reads as "Claude Haiku 5.5"; anything else stays as recorded. */
export const modelName = (id: string): string =>
  id.replace(/^claude-([a-z])([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/, (_, a: string, rest: string, major: string, minor?: string) =>
    `Claude ${a.toUpperCase()}${rest} ${major}${minor ? `.${minor}` : ''}`);

export function runFacts(run: Run): string {
  const { model, wallMs, costUsd } = run.usage;
  const seconds = Math.max(1, Math.round(wallMs / 1000));
  const time = seconds < 90 ? count(seconds, 'second') : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
  const cost = costUsd >= 0.01 ? `$${costUsd.toFixed(2)}` : 'less than one cent';
  return `Recorded run by ${modelName(model)}: ${count(run.steps.length, 'step')}, ${time}, ${cost}.`;
}
