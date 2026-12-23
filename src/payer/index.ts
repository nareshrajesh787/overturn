import { normalise } from '../core/facts.ts';
import type { CaseFile, Citation, ClaimChange, Decision, Doc, Path, PayerDecision } from '../core/types.ts';
import { getCase } from '../data/index.ts';
import { ANSWERS, type Answer, type Proof } from './answers.ts';

/**
 * The simulated payer. It reads what was sent, never what the sender says about it: every quote is looked up in the
 * original case record, so a persuasive letter with nothing behind it is upheld.
 */

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const total = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);
const fold = (text: string) => normalise(text).toLowerCase();
const list = (items: string[]) => items.join('; ');

const result = (kind: PayerDecision['result'], explanation: string, recovered = 0): PayerDecision => ({ result: kind, recovered, explanation });

function answer(id: string): Answer {
  const found = Object.hasOwn(ANSWERS, id) ? ANSWERS[id] : undefined;
  if (!found) throw new Error(`The simulated payer has no case "${id}".`);
  return found;
}

/** Spoilers. Show only after a decision has been made. */
export function answerFor(id: string): { path: Path; recoverable: number; lesson: string } {
  const a = answer(id);
  return { path: a.path, recoverable: total(Object.values(a.pays)), lesson: a.lesson };
}

function payLines(a: Answer, lines: number[], shortfall: string): PayerDecision {
  const paid = total(lines.map((l) => a.pays[l] ?? 0));
  if (lines.length === Object.keys(a.pays).length) return result('paid', `Approved. We will pay ${dollars(paid)}.`, paid);
  return result('partly_paid', `Approved in part. We will pay ${dollars(paid)}. ${shortfall}`, paid);
}

function proven(proof: Proof, citations: Citation[], attachments: Set<string>): boolean {
  const shown = ({ doc, phrases }: { doc: string; phrases?: string[] }) => attachments.has(doc)
    && citations.some((c) => c.docId === doc && (!phrases || phrases.some((p) => fold(c.quote).includes(fold(p)))));
  return proof.any.some((source) => shown(source) && (!source.and || shown(source.and)));
}

function reviewAppeal(a: Answer, docs: Doc[], decision: Decision): PayerDecision {
  if (a.path !== 'appeal') return result('upheld', a.toAppeal ?? 'The denial is upheld.');
  const letter = decision.letter;
  if (!letter) return result('upheld', 'No appeal letter was received. The denial is upheld.');

  const citations = letter.paragraphs.flatMap((p) => p.citations);
  const invented = citations.find((c) => {
    const doc = docs.find((d) => d.id === c.docId);
    return !doc || !fold(c.quote) || !fold(doc.text).includes(fold(c.quote));
  });
  if (invented) return result('upheld', `The letter quotes "${invented.quote}", which is not in the record it names. The denial is upheld.`);

  const attachments = new Set(letter.attachments);
  const missing = (a.proofs ?? []).filter((p) => !proven(p, citations, attachments));
  const needed = missing.filter((p) => !p.lines);
  if (needed.length > 0) return result('upheld', `The denial is upheld. We did not find: ${list(needed.map((p) => p.missing))}.`);

  const unproven = new Set(missing.flatMap((p) => p.lines ?? []));
  const lines = Object.keys(a.pays).map(Number).filter((l) => !unproven.has(l));
  const shortfall = `We did not find: ${list(missing.map((p) => p.missing))}.`;
  return lines.length === 0 ? result('upheld', `The denial is upheld. ${shortfall}`) : payLines(a, lines, shortfall);
}

/** Modifier order and separators do not change what a claim says. */
function sameValue(field: ClaimChange['field'], a: string, b: string): boolean {
  const tidy = (v: string) => v.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  return field === 'modifiers' ? [...new Set(tidy(a))].sort().join() === [...new Set(tidy(b))].sort().join() : tidy(a).join() === tidy(b).join();
}

function reviewCorrection(a: Answer, decision: Decision): PayerDecision {
  if (a.path !== 'corrected_claim' || !a.corrections) return result('rejected', a.toCorrection);
  const changes = decision.changes ?? [];
  if (changes.length === 0) return result('rejected', 'The corrected claim is identical to the claim already processed.');

  const wrong = changes.filter((c) => !a.corrections!.some((ok) => ok.line === c.line && ok.field === c.field && ok.to.some((to) => sameValue(c.field, to, c.to))));
  if (wrong.length > 0) {
    const what = wrong.map((c) => `line ${c.line} ${c.field} changed to "${c.to}"`);
    return result('rejected', `${a.toCorrection} Not accepted: ${list(what)}. A change the record does not support would be a false claim.`);
  }

  const fixed = a.corrections.filter((ok) => changes.some((c) => c.line === ok.line)).map((ok) => ok.line);
  const left = a.corrections.filter((ok) => !fixed.includes(ok.line)).map((ok) => ok.line);
  if (left.length > 0 && a.allCorrections) return result('rejected', a.toCorrection);
  // When the payer holds the whole claim, fixing it releases every line, including those that needed no change.
  if (a.allCorrections) return payLines(a, Object.keys(a.pays).map(Number), '');
  return payLines(a, fixed, `Still denied as first billed: line ${left.join(', line ')}.`);
}

/** Decides what the payer does with a decision. Same input, same answer. */
export function adjudicate(file: CaseFile, decision: Decision | null): PayerDecision {
  const a = answer(file.id);
  // Evidence is checked against the original record, not the copy that came with the decision.
  const docs = getCase(file.id)?.docs ?? [];
  const open = total(Object.values(a.pays));

  if (!decision) return result('not_submitted', 'No decision was reached and nothing was sent. The denial stands.');
  if (decision.path === 'write_off') {
    return result('not_submitted', a.path === 'write_off'
      ? 'Nothing was sent. The balance is written off, and the denial was correct.'
      : `Nothing was sent and the denial stands.${open > 0 ? ` ${dollars(open)} that could have been paid was not pursued.` : ''}`);
  }
  if (decision.path === 'need_info') {
    return result('not_submitted', a.path === 'need_info' && decision.request?.to === a.ask
      ? 'Nothing has been sent yet. The claim is on hold until the record is complete.'
      : 'Nothing was sent. The request went to someone who cannot supply what is missing, or nothing was missing. The denial stands.');
  }

  if (file.today > file.disputeBy) return result('dismissed', `Dismissed without review. The last day to dispute this claim was ${file.disputeBy}.`);
  return decision.path === 'appeal' ? reviewAppeal(a, docs, decision) : reviewCorrection(a, decision);
}
