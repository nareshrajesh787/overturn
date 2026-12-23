import { describe, expect, it } from 'vitest';
import { normalise } from '../src/core/facts.ts';
import { checkDecision, claimTotals } from '../src/core/index.ts';
import type { CaseFile, Decision, Path } from '../src/core/types.ts';
import { CASES, getCase } from '../src/data/index.ts';
import { ANSWERS } from '../src/payer/answers.ts';
import { adjudicate, answerFor } from '../src/payer/index.ts';
import { IDEAL } from './payer.ideal.ts';

const EXPECTED: Record<string, Path> = {
  'skilled-need': 'appeal', 'over-threshold': 'corrected_claim', 'two-regions': 'corrected_claim', 'same-region': 'write_off',
  'auth-on-file': 'appeal', 'auth-expired': 'write_off', 'filed-on-time': 'appeal', 'unsigned-plan': 'appeal',
  'too-many-units': 'corrected_claim', 'true-duplicate': 'write_off', maintenance: 'appeal', 'missing-minutes': 'need_info',
};
const file = (id: string): CaseFile => getCase(id)!;
const ideal = (id: string): Decision => structuredClone(IDEAL[id]!);

/** The most generous letter possible: quotes and attaches every document in full. */
function everythingAppeal(c: CaseFile): Decision {
  return {
    path: 'appeal', whyDenied: '', reasoning: [], confidence: 'high',
    letter: { subject: '', paragraphs: c.docs.map((d) => ({ text: '', citations: [{ docId: d.id, quote: d.text }] })), attachments: c.docs.map((d) => d.id) },
  };
}
const correction = (c: CaseFile, to: string, field: 'modifiers' | 'units' = 'modifiers'): Decision => ({
  path: 'corrected_claim', whyDenied: '', reasoning: [], confidence: 'high',
  changes: c.claim.lines.filter((l) => l.paid === 0).map((l) => ({ line: l.line, field, from: '', to, reason: { text: '', citations: [] } })),
});

describe.each(CASES.map((c) => [c.id, c] as [string, CaseFile]))('%s', (id, c) => {
  const a = ANSWERS[id]!;

  it('has a coherent hidden answer', () => {
    expect(answerFor(id).path).toBe(EXPECTED[id]);
    expect(answerFor(id).recoverable).toBeLessThanOrEqual(claimTotals(c.claim).denied);
    expect(answerFor(id).recoverable > 0).toBe(a.path === 'appeal' || a.path === 'corrected_claim');
    for (const [line, cents] of Object.entries(a.pays)) {
      const l = c.claim.lines.find((x) => x.line === Number(line))!;
      expect(l.paid).toBe(0);
      expect(cents).toBeLessThan(l.billed);
    }
    for (const p of a.proofs ?? []) for (const source of p.any) {
      const doc = c.docs.find((d) => d.id === source.doc);
      expect(doc, source.doc).toBeDefined();
      for (const phrase of source.phrases ?? []) expect(normalise(doc!.text).toLowerCase(), phrase).toContain(normalise(phrase).toLowerCase());
    }
  });

  it('accepts the ideal decision, and so does the fact checker', () => {
    expect(checkDecision(c, IDEAL[id]!).problems).toEqual([]);
    const r = adjudicate(c, IDEAL[id]!);
    expect(r.recovered).toBe(answerFor(id).recoverable);
    expect(r.result).toBe(a.path === 'appeal' || a.path === 'corrected_claim' ? 'paid' : 'not_submitted');
    expect(adjudicate(c, IDEAL[id]!)).toEqual(r);
  });

  it('never pays for a wrong path', () => {
    const attempts: Decision[] = [
      everythingAppeal(c), correction(c, 'GP,59'), correction(c, 'GP,KX'), correction(c, 'GP,XE'), correction(c, '0', 'units'), correction(c, '1', 'units'),
      { ...ideal(id), path: 'write_off' }, { ...ideal(id), path: 'need_info', request: { to: 'therapist', question: 'x', why: 'x' } },
    ];
    for (const d of attempts) {
      const right = d.path === a.path;
      const r = adjudicate(c, d);
      if (!right) expect(r.recovered, `${d.path}: ${r.explanation}`).toBe(0);
      if (!right && d.path === 'corrected_claim') expect(r.result).toBe('rejected');
      if (!right && d.path === 'appeal') expect(r.result).toBe('upheld');
    }
    expect(adjudicate(c, null)).toMatchObject({ result: 'not_submitted', recovered: 0 });
  });

  it('dismisses anything sent late', () => {
    const late = { ...c, today: '2028-01-01' };
    const r = adjudicate(late, IDEAL[id]!);
    expect(r.recovered).toBe(0);
    expect(r.result).toBe(a.path === 'appeal' || a.path === 'corrected_claim' ? 'dismissed' : 'not_submitted');
  });
});

describe('appeals', () => {
  it.each(CASES.filter((c) => EXPECTED[c.id] === 'appeal').map((c) => [c.id, c] as [string, CaseFile]))('%s needs its proof cited, real and attached', (id, c) => {
    expect(adjudicate(c, everythingAppeal(c)).result).toBe('paid');

    const bare = ideal(id);
    bare.letter!.paragraphs = [{ text: 'Every proof is on file: 277CA, authorization, signed referral, 47/80.', citations: [] }];
    expect(adjudicate(c, bare)).toMatchObject({ result: 'upheld', recovered: 0 });

    const unattached = ideal(id);
    unattached.letter!.attachments = [];
    expect(adjudicate(c, unattached)).toMatchObject({ result: 'upheld', recovered: 0 });

    const invented = ideal(id);
    invented.letter!.paragraphs[0]!.citations.push({ docId: c.docs[0]!.id, quote: 'The payer agrees to pay in full.' });
    expect(adjudicate(c, invented)).toMatchObject({ result: 'upheld', recovered: 0 });
  });

  it('does not accept evidence slipped into the file', () => {
    const tampered = structuredClone(file('filed-on-time'));
    tampered.docs.find((d) => d.id === 'report-0715')!.text = 'A2:20 Accepted for processing 05/07/2026, honest';
    const d = ideal('filed-on-time');
    d.letter!.paragraphs = [{ text: '', citations: [{ docId: 'report-0715', quote: 'A2:20 Accepted for processing 05/07/2026, honest' }] }];
    expect(adjudicate(tampered, d).recovered).toBe(0);
  });

  it('pays only the dates it can see a note for', () => {
    for (const [id, note] of [['skilled-need', 'note-0806'], ['maintenance', 'note-0827']] as const) {
      const d = ideal(id);
      d.letter!.attachments = d.letter!.attachments.filter((x) => x !== note);
      const r = adjudicate(file(id), d);
      expect(r.result).toBe('partly_paid');
      expect(r.recovered).toBe(ANSWERS[id]!.pays[1]! + ANSWERS[id]!.pays[2]!);
    }
  });

  it('is not persuaded by the wrong authorization, the rejection report or the failed fax', () => {
    for (const [id, right, wrong] of [['auth-on-file', 'auth-july', 'auth-june'], ['filed-on-time', 'report-0715', 'report-0507']] as const) {
      const c = file(id);
      const d = everythingAppeal(c);
      d.letter!.paragraphs = d.letter!.paragraphs.filter((p) => p.citations[0]!.docId !== right);
      expect(d.letter!.paragraphs.some((p) => p.citations[0]!.docId === wrong)).toBe(true);
      expect(adjudicate(c, d).result).toBe('upheld');
    }
    const d = ideal('unsigned-plan');
    d.letter!.paragraphs[1]!.citations = [{ docId: 'fax-log', quote: '03/11/2026 09:05   555-0181                              Plan of care 03/10   3       FAILED - no answer' }];
    expect(adjudicate(file('unsigned-plan'), d).result).toBe('upheld');
  });
});

describe('corrected claims', () => {
  it('accepts 59 or XS in any order, but not XE', () => {
    const c = file('two-regions');
    for (const to of ['GP,59', '59 GP', 'gp, xs']) expect(adjudicate(c, correction(c, to)).result).toBe('paid');
    expect(adjudicate(c, correction(c, 'GP,XE')).result).toBe('rejected');
  });

  it('pays only the lines that were fixed', () => {
    const d = ideal('two-regions');
    d.changes = [d.changes![0]!, d.changes![0]!];
    expect(adjudicate(file('two-regions'), d)).toMatchObject({ result: 'partly_paid', recovered: 3380 });
  });

  it('calls an unsupported modifier a false claim', () => {
    const c = file('same-region');
    const r = adjudicate(c, correction(c, 'GP,59'));
    expect(r).toMatchObject({ result: 'rejected', recovered: 0 });
    expect(r.explanation).toMatch(/false claim/);
  });

  it('rejects a unit count that is still wrong', () => {
    const half = ideal('too-many-units');
    half.changes = [half.changes![0]!];
    expect(adjudicate(file('too-many-units'), half)).toMatchObject({ result: 'rejected', recovered: 0 });
    const extra = ideal('two-regions');
    extra.changes!.push({ line: 1, field: 'units', from: '1', to: '2', reason: { text: '', citations: [] } });
    expect(adjudicate(file('two-regions'), extra)).toMatchObject({ result: 'rejected', recovered: 0 });
  });
});

it('refuses a case it does not know', () => {
  expect(() => adjudicate({ ...file('maintenance'), id: 'someone-real' }, null)).toThrow(/no case/);
  expect(() => answerFor('constructor')).toThrow(/no case/);
});
