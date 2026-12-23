import { extractFacts, normalise, supports, type Fact } from './facts.ts';
import type { CaseFile, CheckProblem, CheckResult, Claim, Decision, Doc, Statement } from './types.ts';
import { daysLeft } from './rules.ts';

/** Short enough for "Total timed: 38", long enough that a stray digit is not a quotation. */
const MIN_QUOTE = 8;

/** Sentences that ask, thank or point to enclosures assert nothing, so they may stand without proof. */
const COURTESY = /^(?:dear\b|to whom|re:|we (?:respectfully |formally )?(?:request|ask|appeal|are (?:writing|requesting|appealing)|appreciate|look forward|would)|i am (?:writing|requesting)|please\b|thank you|sincerely|respectfully|(?:the )?(?:enclosed|attached|supporting|following) (?:records?|documents?|documentation|notes?)|(?:records?|documents?|documentation) (?:is|are) (?:enclosed|attached)|if (?:you|additional|further|any)|this (?:letter|is (?:a|our) (?:formal |first-level |written )?(?:appeal|request)))/i;

export function sentences(text: string): string[] {
  return normalise(text).split(/(?<=[.!?])\s+(?=["'(]?[A-Z])/).filter(Boolean);
}

export function quoteIn(doc: Doc, quote: string): boolean {
  return normalise(doc.text).includes(normalise(quote));
}

/** What the claim itself establishes, so letters can name the visit, codes and amounts without quoting a document. */
function claimFacts(claim: Claim, file: CaseFile): Fact[] {
  const texts = [claim.submittedOn, file.deniedOn, file.disputeBy, claim.patient.dob];
  let billed = 0;
  let paid = 0;
  for (const l of claim.lines) {
    billed += l.billed;
    paid += l.paid;
    texts.push(l.date, `${l.units} units`, ...l.adjustments.map((a) => `${a.group}-${a.carc}`));
  }
  const facts = extractFacts(texts.join(' ; '));
  const money = [billed, paid, billed - paid, ...claim.lines.flatMap((l) => [l.billed, l.paid, l.billed - l.paid, ...l.adjustments.map((a) => a.amount)])];
  for (const cents of money) facts.push({ type: 'money', value: String(cents), raw: '' });
  return facts;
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
  }

  if (s.citations.length === 0) {
    const bare = sentences(s.text).find((x) => !COURTESY.test(x));
    if (bare) add('missing_citation', `Nothing on file is cited for: "${bare}"`);
  }
  const reported = new Set<string>();
  for (const fact of extractFacts(withoutIds(s.text, file.claim))) {
    if (reported.has(fact.raw) || support.some((source) => supports(source, fact))) continue;
    reported.add(fact.raw);
    const shown = fact.unit && fact.type === 'number' ? `${fact.raw} ${fact.unit}` : fact.raw;
    add('unsupported_number', `"${shown}" is not in the text cited for this sentence.`);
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

  if ((d.path === 'appeal' || d.path === 'corrected_claim') && daysLeft(file) < 0) {
    add('path', 'past_deadline', `The last day to dispute this was ${file.disputeBy}.`);
  }

  if (d.path === 'appeal') {
    const letter = d.letter;
    if (!letter || letter.paragraphs.length === 0) add('letter', 'incomplete', 'An appeal needs a letter.');
    else {
      check({ text: letter.subject, citations: [] }, 'letter.subject');
      // A subject line is a label, not a claim; only its figures are checked.
      for (let i = problems.length - 1; i >= 0; i--) if (problems[i]!.where === 'letter.subject' && problems[i]!.kind === 'missing_citation') problems.splice(i, 1);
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
    d.changes?.forEach((c, i) => {
      const where = `changes[${i}]`;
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
      if (c.reason.citations.length === 0) add(`${where}.reason`, 'missing_citation', 'A change to a claim must cite the record that supports it.');
      statements.push(c.reason);
      // The new value is what is being proposed, so it may appear in the reason.
      checkStatement(c.reason, `${where}.reason`, file, [...base, ...extractFacts(c.field === 'units' ? `${c.to} units` : c.to)], problems);
    });
  } else if (d.changes?.length) add('changes', 'incomplete', 'Only a corrected claim changes claim lines.');

  if (d.path === 'need_info' && (!d.request?.question.trim() || !d.request.why.trim())) add('request', 'incomplete', 'Say who to ask, what to ask, and why it matters.');

  return { ok: problems.length === 0, problems, statements: statements.length, citations: statements.reduce((n, s) => n + s.citations.length, 0) };
}
