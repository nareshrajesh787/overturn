import { extractFacts, normalise, supports, type Fact } from './facts.ts';
import type { CaseFile, CheckProblem, CheckResult, Claim, ClaimChange, Decision, Doc, ServiceLine, Statement } from './types.ts';
import { CPT, daysLeft, timedUnits } from './rules.ts';

/** Short enough for "Total timed: 38", long enough that a stray digit is not a quotation. */
const MIN_QUOTE = 8;

/**
 * Sentences that ask, thank or point to enclosures may stand without proof. To count, the whole sentence must be built from
 * these words: one that also says anything about the patient, the care or what someone agreed to needs a citation.
 */
const OPENING = /^(?:dear|to|re|regarding|we|i|please|thank|sincerely|respectfully|if|this letter|this is|enclosed|attached|the (?:enclosed|attached|following|supporting)|copies|for these reasons)\b/i;
const COURTESY = new Set(`a accordingly account additional as-billed every office billing administrative all allow am amount and any appeal appealing appeals appreciate are as ask asking at
  attached attention balance be because-of behalf below billed both by call claim claims clinic concerning consider consideration contact copies copy date dated
  dates dear decision denial denials denied determination each enclosed first-level following for formal formally forward from full further glad happy have
  hear hearing id if in included information is issue it its letter level line lines listed look looking matter may me member need notes number of on or our
  overturn pay paid payable payment please procedure process prompt promptly provide provider questions re reach reason reasons reconsider reconsideration records
  record redetermination regarding release remaining remit reply report reports reprocess request requesting require respectfully response reverse review reviewing
  service services sincerely support supporting team thank that the therapy these this those time to total under units us visit visits we will with would write
  writing written you your documents documentation document department appeals reviewer`.split(/\s+/));
const SUBJECT = new Set('timely filing medical necessity prior authorization certification plan care modifier code codes physical duplicate medicare reopening maintenance skilled patient treatment coverage'.split(' '));
/** "The claim was paid", "you have paid": statements of fact made only of courtesy words. */
const ASSERTS_PAYMENT = /\b(?:is|are|have|it|you|we|provider|decision|team|claims?|services?|visits?)\s+(?:paid|payable)\b/i;

function isCourtesy(sentence: string, claim: Claim, extra?: Set<string>): boolean {
  if (!extra && (!OPENING.test(sentence) || ASSERTS_PAYMENT.test(sentence))) return false;
  let rest = withoutIds(sentence, claim);
  for (const name of [claim.patient.name, claim.payer, claim.provider]) if (name) rest = rest.replace(new RegExp(escape(normalise(name)), 'gi'), ' ');
  rest = rest.replace(/\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?(?=\s+\d)/gi, ' ').replace(/\b(?:CO|PR|OA|PI)-?\d+\b/g, ' ');
  const known = new Set([claim.payer, claim.provider].flatMap((n) => normalise(n).toLowerCase().split(/[^a-z]+/)));
  return rest.toLowerCase().split(/[^a-z-]+/).map((w) => w.replace(/^-+|-+$/g, '')).filter((w) => w.length > 0)
    .every((w) => COURTESY.has(w) || known.has(w) || extra?.has(w) || w in NUMBERS);
}
const NUMBERS: Record<string, true> = { one: true, two: true, three: true, four: true, five: true, six: true, seven: true, eight: true, nine: true, ten: true };

export function sentences(text: string): string[] {
  return normalise(text).split(/(?<=[.!?])\s+(?=["'(]?[A-Z])/).filter(Boolean);
}

export function quoteIn(doc: Doc, quote: string): boolean {
  const text = normalise(doc.text);
  const wanted = normalise(quote);
  if (!wanted) return false;
  for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + 1)) {
    // Cutting "12 deg" out of "112 deg", or "3" out of "3+/5", would change what the record says.
    const before = text.slice(Math.max(0, at - 2), at);
    const after = text.slice(at + wanted.length, at + wanted.length + 2);
    const cutsStart = /\w/.test(wanted[0]!) && (/\w$/.test(before) || (/\d/.test(wanted[0]!) && /(?:\d[.,/:+-]|\/|\$)$/.test(before)));
    const last = wanted.at(-1)!;
    const cutsEnd = /\w/.test(last) && (/^\w/.test(after) || (/\d/.test(last) && /^(?:[.,/:]\d|[+-]?\/|%)/.test(after)));
    if (!cutsStart && !cutsEnd) return true;
  }
  return false;
}

/** What the claim itself establishes, so letters can name the visit, codes and amounts without quoting a document. */
function claimFacts(claim: Claim, file: CaseFile): Fact[] {
  const texts = [claim.submittedOn, file.deniedOn, file.disputeBy];
  let billed = 0;
  let paid = 0;
  for (const l of claim.lines) {
    billed += l.billed;
    paid += l.paid;
    texts.push(l.date, `${l.units} units`, ...l.adjustments.map((a) => `${a.group}-${a.carc}`));
  }
  const facts = extractFacts(texts.join(' ; '));
  const count = (n: number, unit: string) => facts.push({ type: 'number', value: String(n), unit, raw: '' });
  count(claim.lines.length, 'lines');
  count(claim.lines.filter((l) => l.paid === 0).length, 'lines');
  count(new Set(claim.lines.map((l) => l.date)).size, 'visits');
  count(claim.lines.reduce((n, l) => n + l.units, 0), 'units');
  for (const l of claim.lines) facts.push({ type: 'code', value: `line:${l.line}`, raw: '' });
  const money = [billed, paid, billed - paid, ...claim.lines.flatMap((l) => [l.billed, l.paid, l.billed - l.paid, ...l.adjustments.map((a) => a.amount)])];
  for (const cents of money) facts.push({ type: 'money', value: String(cents), raw: '' });
  return facts.map((f) => ({ ...f, exactUnit: true }));
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Removes identifiers the claim establishes, matched whole, so the digits inside "1AB2" never vouch for "2 degrees". */
function withoutIds(text: string, claim: Claim): string {
  const ids = [claim.id, claim.patient.memberId, ...claim.lines.flatMap((l) => [l.cpt, ...l.remarks])].filter((id) => id.length > 2);
  let out = normalise(text);
  for (const id of ids) out = out.replace(new RegExp(`(?<![\\w-])${escape(normalise(id))}(?![\\w-])`, 'gi'), ' ');
  const modifiers = claim.lines.flatMap((l) => l.modifiers).map(escape);
  return modifiers.length ? out.replace(new RegExp(`\\bmodifiers?\\s+(?:${modifiers.join('|')})\\b`, 'gi'), 'modifier') : out;
}

const SIDE = /\b(left|right)\s+(?:\w+\s+){0,2}?(?:knee|hip|shoulder|ankle|foot|hand|wrist|elbow|leg|arm|side|thigh|calf|hamstring|quad\w*|glute\w*|rotator|lower|upper|lumbar|cervical|heel|toe|scapula\w*)/gi;
const QUOTED_SIDE = /\b(left|right)\b|(?<![\w-])([LR])(?=\s+[A-Za-z])/gi;

/** The side a sentence names, when the text it cites names only the other one. */
function wrongSide(text: string, quotes: string[]): string | undefined {
  const cited = new Set(quotes.flatMap((q) => [...q.matchAll(QUOTED_SIDE)].filter((m) => m[1] || /[LR]/.test(m[2]!)).map((m) => (m[1] ?? (m[2] === 'L' ? 'left' : 'right')).toLowerCase())));
  if (cited.size === 0) return undefined;
  return [...text.matchAll(SIDE)].map((m) => m[1]!.toLowerCase()).find((side) => !cited.has(side));
}

function checkFigures(text: string, where: string, file: CaseFile, support: Fact[], problems: CheckProblem[], source: string): void {
  const reported = new Set<string>();
  if (/\b(?:born|birth|DOB)\b/i.test(text)) support = [...support, ...extractFacts(file.claim.patient.dob)];
  for (const fact of extractFacts(withoutIds(text, file.claim))) {
    if (reported.has(fact.raw) || support.some((known) => supports(known, fact))) continue;
    reported.add(fact.raw);
    const shown = fact.unit && fact.type === 'number' && !/[a-z]/i.test(fact.raw) ? `${fact.raw} ${fact.unit}` : fact.raw;
    problems.push({ where, kind: 'unsupported_number', message: `"${shown}" is not in the text ${source}.` });
  }
}

function checkStatement(s: Statement, where: string, file: CaseFile, base: Fact[], problems: CheckProblem[]): void {
  const add = (kind: CheckProblem['kind'], message: string) => problems.push({ where, kind, message });
  if (!s.text.trim()) {
    add('incomplete', 'This sentence is empty.');
    return;
  }

  const support = [...base];
  for (const c of s.citations) {
    const doc = file.docs.find((d) => d.id === c.docId);
    if (!doc) { add('unknown_document', `There is no document "${c.docId}" on file.`); continue; }
    if (normalise(c.quote).length < MIN_QUOTE) { add('quote_not_found', `The quote "${c.quote}" is too short to prove anything.`); continue; }
    if (!quoteIn(doc, c.quote)) { add('quote_not_found', `"${c.quote}" does not appear in ${doc.title}.`); continue; }
    support.push(...extractFacts(`${c.quote} ; ${doc.title} ; ${doc.date}`));
    // Naming the rule a cited policy states is fair even when the quote stops before the reference.
    if (doc.kind === 'payer_policy') support.push(...extractFacts(doc.text).filter((f) => f.type === 'code'));
  }

  if (s.citations.length === 0) {
    const bare = sentences(s.text).find((x) => !isCourtesy(x, file.claim));
    if (bare) add('missing_citation', `Nothing on file is cited for: "${bare}"`);
  }
  checkFigures(s.text, where, file, support, problems, 'cited for this sentence');
  const side = wrongSide(s.text, s.citations.map((c) => c.quote));
  if (side) add('wrong_side', `This says ${side}, but the text cited for it names the other side.`);
}

const SEPARATE = new Set(['59', 'XE', 'XS', 'XP', 'XU']);

/** Clock times such as "10:27-10:42  97140" in a treatment note, in minutes. */
function timeBlocks(note: string): { cpt: string; from: number; to: number }[] {
  return [...normalise(note).matchAll(/\b(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\s+([0-9A-Z]{5})\b/g)].map((m) => {
    const from = Number(m[1]) * 60 + Number(m[2]);
    const to = Number(m[3]) * 60 + Number(m[4]);
    return { cpt: m[5]!, from, to: to < from ? to + 720 : to };
  });
}

/** What the record must show before a claim line may be changed. */
function checkChange(c: ClaimChange, line: ServiceLine, all: ClaimChange[], file: CaseFile, refuse: (message: string) => void): void {
  const cited = file.docs.filter((x) => c.reason.citations.some((q) => q.docId === x.id && quoteIn(x, q.quote)));
  const note = cited.find((x) => x.kind === 'daily_note' && x.date === line.date);
  if (!cited.some((x) => !['payer_policy', 'denial_letter', 'billing_note'].includes(x.kind))) refuse('A change to a claim must cite the patient\'s record, not only a rule or an office note.');

  if (c.field === 'units') {
    const minutes = /total\s+timed\D{0,20}?(\d+)\s*min/i.exec(note?.text ?? '')?.[1];
    if (!note) return refuse(`Cite the treatment note for ${line.date}: units come from its minutes.`);
    if (!minutes) return refuse(`The note for ${line.date} gives no total timed minutes, so it cannot support a number of units.`);
    const billed = file.claim.lines.filter((l) => l.date === line.date && CPT[l.cpt]?.timed)
      .reduce((n, l) => n + Number(all.find((x) => x.line === l.line && x.field === 'units')?.to ?? l.units), 0);
    if (billed > timedUnits(Number(minutes))) refuse(`${minutes} timed minutes support ${timedUnits(Number(minutes))} timed units on ${line.date}. This claim would bill ${billed}.`);
  }
  if (c.field === 'cpt' && !note?.text.includes(c.to)) refuse(`Cite the treatment note for ${line.date} that records ${c.to}.`);
  if (c.field === 'modifiers') {
    const next = c.to.toUpperCase().split(/[\s,]+/).filter(Boolean);
    if (line.modifiers.includes('GP') && !next.includes('GP')) refuse('GP marks the line as physical therapy and has to stay.');
    if (next.some((m) => SEPARATE.has(m) && !line.modifiers.includes(m))) {
      if (!note) return refuse(`Cite the treatment note for ${line.date} that shows the services were separate.`);
      const blocks = timeBlocks(note.text);
      const others = new Set(file.claim.lines.filter((l) => l.date === line.date && l.line !== line.line).map((l) => l.cpt));
      const clash = blocks.filter((x) => x.cpt === line.cpt).flatMap((x) => blocks.filter((y) => others.has(y.cpt) && y.cpt !== x.cpt && x.from < y.to && y.from < x.to))[0];
      if (clash) refuse(`The note for ${line.date} shows ${line.cpt} and ${clash.cpt} at the same time, so they were not separate services.`);
    }
  }
}

/** The gate. Nothing can be approved unless this returns ok. */
export function checkDecision(file: CaseFile, d: Decision): CheckResult {
  const problems: CheckProblem[] = [];
  const add = (where: string, kind: CheckProblem['kind'], message: string) => problems.push({ where, kind, message });
  const base = claimFacts(file.claim, file);
  const statements: Statement[] = [];
  const check = (s: Statement, where: string) => { statements.push(s); checkStatement(s, where, file, base, problems); };

  d.reasoning.forEach((s, i) => check(s, `reasoning[${i}]`));
  if (!d.reasoning.some((s) => s.citations.length > 0)) add('reasoning', 'incomplete', 'The reasoning must rest on at least one document.');

  // The summary and the question carry no citations of their own, so their figures must come from what the reasoning cites.
  const cited = d.reasoning.flatMap((s) => s.citations).filter((c) => file.docs.some((x) => x.id === c.docId && quoteIn(x, c.quote)));
  const fromReasoning = [...base, ...extractFacts(cited.map((c) => c.quote).join(' ; '))];
  const denials = file.docs.filter((x) => x.kind === 'denial_letter').map((x) => x.text).join(' ; ');
  checkFigures(d.whyDenied, 'whyDenied', file, [...fromReasoning, ...extractFacts(denials)], problems, 'of the denial, or cited in the reasoning');
  if (d.path === 'need_info' && d.request) {
    const visitDates = new Set(file.claim.lines.map((l) => l.date));
    const sameVisit = cited.filter((c) => visitDates.has(file.docs.find((x) => x.id === c.docId)!.date)).map((c) => c.quote).join(' ; ');
    // Minutes from another visit would suggest the answer, and the record has to come from the person who was there.
    const fair = [...fromReasoning.filter((f) => f.unit !== 'minutes' && f.type !== 'ratio' && (f.unit || f.type !== 'number')), ...extractFacts(sameVisit)];
    checkFigures(d.request.question, 'request', file, fair, problems, 'cited for the visit in question');
    checkFigures(d.request.why, 'request', file, fromReasoning, problems, 'cited in the reasoning');
  }

  if ((d.path === 'appeal' || d.path === 'corrected_claim') && daysLeft(file) < 0) {
    add('path', 'past_deadline', `The last day to dispute this was ${file.disputeBy}.`);
  }

  if (d.path === 'appeal') {
    const letter = d.letter;
    if (!letter || letter.paragraphs.length === 0) add('letter', 'incomplete', 'An appeal needs a letter.');
    else {
      checkFigures(letter.subject, 'letter.subject', file, base, problems, 'of the claim');
      if (!letter.subject.trim()) add('letter.subject', 'incomplete', 'The letter needs a subject line.');
      else if (!isCourtesy(letter.subject, file.claim, SUBJECT)) add('letter.subject', 'missing_citation', 'Keep the subject to what the letter is and which claim it is about.');
      letter.paragraphs.forEach((s, i) => check(s, `letter.paragraphs[${i}]`));
      if (!letter.paragraphs.some((s) => s.citations.length > 0)) add('letter', 'incomplete', 'The letter cites no evidence.');
      for (const id of letter.attachments) if (!file.docs.some((x) => x.id === id)) add('letter.attachments', 'unknown_document', `There is no document "${id}" to attach.`);
      const cited = new Set(letter.paragraphs.flatMap((s) => s.citations.map((c) => c.docId)));
      for (const id of cited) {
        const doc = file.docs.find((x) => x.id === id);
        // The payer already has its own policy and its own denial.
        if (!doc || doc.kind === 'payer_policy' || doc.kind === 'denial_letter') continue;
        if (!letter.attachments.includes(id)) add('letter.attachments', 'not_attached', `${doc.title} is cited but not attached.`);
      }
    }
  } else if (d.letter) add('letter', 'incomplete', 'Only an appeal carries a letter.');

  if (d.path === 'corrected_claim') {
    if (!d.changes?.length) add('changes', 'incomplete', 'A corrected claim needs at least one change.');
    const seen = new Set<string>();
    d.changes?.forEach((c, i) => {
      const where = `changes[${i}]`;
      if (seen.has(`${c.line} ${c.field}`)) add(where, 'invalid_change', `Line ${c.line} ${c.field} is changed more than once.`);
      seen.add(`${c.line} ${c.field}`);
      const line = file.claim.lines.find((l) => l.line === c.line);
      if (!line) {
        add(where, 'invalid_change', `The claim has no line ${c.line}.`);
        return;
      }
      const current = c.field === 'units' ? String(line.units) : c.field === 'cpt' ? line.cpt : line.modifiers.join(',');
      const tidy = (x: string) => x.toUpperCase().split(/[\s,]+/).filter(Boolean).join(',');
      if (tidy(c.from) !== tidy(current)) add(where, 'invalid_change', `Line ${c.line} has ${c.field} "${current || 'none'}", not "${c.from}".`);
      if (tidy(c.to) === tidy(c.from)) add(where, 'invalid_change', 'This changes nothing.');
      const valid = c.field === 'units' ? /^\d{1,2}$/ : c.field === 'cpt' ? /^[0-9A-Z]{5}$/ : /^(?:[0-9A-Z]{2}(?:,[0-9A-Z]{2}){0,3})?$/;
      if (!valid.test(tidy(c.to))) add(where, 'invalid_change', `"${c.to}" is not a valid value for ${c.field}.`);
      else checkChange(c, line, d.changes!, file, (message) => add(where, 'invalid_change', message));
      if (c.reason.citations.length === 0) add(`${where}.reason`, 'missing_citation', 'A change to a claim must cite the record that supports it.');
      statements.push(c.reason);
      // Units and modifiers being proposed may be named in the reason, because checkChange tests them against the note. A new code may not.
      checkStatement(c.reason, `${where}.reason`, file, c.field === 'cpt' ? base : [...base, ...extractFacts(c.field === 'units' ? `${c.to} units` : c.to)], problems);
    });
  } else if (d.changes?.length) add('changes', 'incomplete', 'Only a corrected claim changes claim lines.');

  if (d.path === 'need_info' && (!d.request?.question.trim() || !d.request.why.trim())) add('request', 'incomplete', 'Say who to ask, what to ask, and why it matters.');

  return { ok: problems.length === 0, problems, statements: statements.length, citations: statements.reduce((n, s) => n + s.citations.length, 0) };
}
