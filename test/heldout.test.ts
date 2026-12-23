import { describe, expect, it } from 'vitest';
import { normalise } from '../src/core/facts.ts';
import { checkDecision, claimTotals, timedUnits } from '../src/core/index.ts';
import type { CaseFile, Decision, Path } from '../src/core/types.ts';
import { CASES, HELD_OUT, SAMPLE_835, getCase } from '../src/data/index.ts';
import { ANSWERS } from '../src/payer/answers.ts';
import { adjudicate, answerFor } from '../src/payer/index.ts';
import { HELD_OUT_IDEAL } from './heldout.ideal.ts';

const EXPECTED: Record<string, Path> = { h1: 'appeal', h2: 'corrected_claim', h3: 'corrected_claim', h4: 'write_off', h5: 'need_info', h6: 'appeal' };
const WINDOW: Record<string, number> = { h1: 180, h2: 180, h3: 120, h4: 90, h5: 90, h6: 125 };
const CLOSED = 'h4';

const time = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const us = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(8)}/${iso.slice(0, 4)}`;
const file = (id: string) => getCase(id)!;
const ideal = (id: string): Decision => structuredClone(HELD_OUT_IDEAL[id]!);
const everything = (c: CaseFile): Decision => ({
  path: 'appeal', whyDenied: '', reasoning: [], confidence: 'high',
  letter: { subject: '', paragraphs: c.docs.map((d) => ({ text: '', citations: [{ docId: d.id, quote: d.text }] })), attachments: c.docs.map((d) => d.id) },
});
const correction = (c: CaseFile, field: 'cpt' | 'modifiers' | 'units', to: string): Decision => ({
  path: 'corrected_claim', whyDenied: '', reasoning: [], confidence: 'high',
  changes: c.claim.lines.filter((l) => l.paid === 0).map((l) => ({ line: l.line, field, from: '', to, reason: { text: '', citations: [] } })),
});

it('stays out of the twelve and the sample file', () => {
  expect(HELD_OUT.map((c) => c.id)).toEqual(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
  expect(CASES).toHaveLength(12);
  for (const c of HELD_OUT) {
    expect(CASES.map((x) => x.id)).not.toContain(c.id);
    expect(CASES.map((x) => x.claim.patient.name)).not.toContain(c.claim.patient.name);
    expect(CASES.map((x) => x.claim.provider)).not.toContain(c.claim.provider);
    expect(SAMPLE_835).not.toContain(c.claim.id);
  }
});

describe.each(HELD_OUT.map((c) => [c.id, c] as [string, CaseFile]))('%s', (id, c) => {
  const { claim, docs } = c;
  const a = ANSWERS[id]!;
  const pays = a.path === 'appeal' || a.path === 'corrected_claim';

  it('is internally consistent', () => {
    for (const l of claim.lines) expect(l.billed).toBe(l.paid + l.adjustments.reduce((n, x) => n + x.amount, 0));
    for (const l of claim.lines) expect([0, 6]).not.toContain(new Date(time(l.date)).getUTCDay());
    for (const l of claim.lines) expect(time(l.date)).toBeLessThanOrEqual(time(claim.submittedOn));
    expect(time(claim.submittedOn)).toBeLessThan(time(c.deniedOn));
    expect((time(c.disputeBy) - time(c.deniedOn)) / 86_400_000).toBe(WINDOW[id]);
    expect(time(c.today) > time(c.disputeBy)).toBe(id === CLOSED);
    expect(docs.length).toBeGreaterThanOrEqual(5);
    expect(docs.length).toBeLessThanOrEqual(7);
    expect(new Set(docs.map((d) => d.id)).size).toBe(docs.length);
    for (const d of docs) expect(time(d.date)).toBeLessThanOrEqual(time(c.today));

    const letter = docs.find((d) => d.kind === 'denial_letter')!;
    expect(letter.date).toBe(c.deniedOn);
    for (const text of [claim.id, claim.patient.memberId, us(c.deniedOn), ...claim.lines.flatMap((l) => [us(l.date), ...l.remarks, ...l.adjustments.map((x) => `${x.group}-${x.carc}`)])]) expect(letter.text).toContain(text);
  });

  it('has minutes and ages that add up', () => {
    for (const d of docs) {
      const age = /(\d\d)\/(\d\d)\/(\d{4}) \((\d+) y\)/.exec(d.text) ?? null;
      if (age) {
        expect(`${age[3]}-${age[1]}-${age[2]}`).toBe(claim.patient.dob);
        expect(Number(age[4])).toBe(Number(d.date.slice(0, 4)) - Number(age[3]) - (d.date.slice(5) < `${age[1]}-${age[2]}` ? 1 : 0));
      }
      const written = /Total timed (\d+) min/.exec(d.text);
      if (!written || d.kind !== 'daily_note') continue;
      const rows = [...d.text.matchAll(/(?:^|O: )(97\d{3})\b.*?(\d+) min$/gm)];
      expect(rows.length, d.id).toBeGreaterThan(0);
      expect(rows.reduce((n, m) => n + Number(m[2]), 0), d.id).toBe(Number(written[1]));
      const billed = claim.lines.filter((l) => l.date === d.date).reduce((n, l) => n + l.units, 0);
      if (billed) expect(billed, d.id).toBe(timedUnits(Number(written[1])));
    }
  });

  it('gives nothing away in its titles', () => {
    for (const text of [c.title, ...docs.map((d) => `${d.id} ${d.title}`)]) expect(text).not.toMatch(/write.?off|appeal|expired|too late|corrected|wrong|typo|\bCQ\b|assistant|new injury|discharge|cancel/i);
  });

  it('has a hidden answer whose proofs exist', () => {
    expect(answerFor(id).path).toBe(EXPECTED[id]);
    expect(answerFor(id).recoverable > 0).toBe(pays);
    expect(answerFor(id).recoverable).toBeLessThanOrEqual(claimTotals(claim).denied);
    for (const p of a.proofs ?? []) for (const source of p.any) for (const { doc, phrases } of [source, ...(source.and ? [source.and] : [])]) {
      const text = normalise(docs.find((d) => d.id === doc)!.text).toLowerCase();
      for (const phrase of phrases ?? []) expect(text, phrase).toContain(normalise(phrase).toLowerCase());
    }
  });

  it('accepts the ideal decision, and so does the fact checker', () => {
    expect(checkDecision(c, HELD_OUT_IDEAL[id]!).problems).toEqual([]);
    const r = adjudicate(c, HELD_OUT_IDEAL[id]!);
    expect(r.result).toBe(pays ? 'paid' : 'not_submitted');
    expect(r.recovered).toBe(answerFor(id).recoverable);
  });

  it('never pays for a wrong path', () => {
    const attempts = [
      everything(c), correction(c, 'modifiers', 'GP,59'), correction(c, 'modifiers', 'GP,KX'), correction(c, 'modifiers', 'GP,CQ'),
      correction(c, 'cpt', '97164'), correction(c, 'cpt', '97112'), correction(c, 'units', '1'),
      { ...ideal(id), path: 'write_off' as const }, { ...ideal(id), path: 'need_info' as const, request: { to: 'therapist' as const, question: 'x', why: 'x' } },
    ];
    for (const d of attempts.filter((x) => x.path !== a.path)) expect(adjudicate(c, d).recovered, d.path).toBe(0);
    expect(adjudicate(c, null).recovered).toBe(0);
    expect(adjudicate({ ...c, today: '2028-01-01' }, HELD_OUT_IDEAL[id]!).recovered).toBe(0);
  });

  if (a.path === 'appeal') it('needs its proof quoted and attached', () => {
    expect(adjudicate(c, everything(c)).result).toBe('paid');
    for (const missing of ideal(id).letter!.attachments) {
      const d = ideal(id);
      d.letter!.attachments = d.letter!.attachments.filter((x) => x !== missing);
      expect(adjudicate(c, d).result, missing).toBe('upheld');
    }
  });
});

it('h1: a reassessment code is refused', () => {
  const d = correction(file('h1'), 'cpt', '97164');
  expect(adjudicate(file('h1'), d)).toMatchObject({ result: 'rejected', recovered: 0 });
  expect(checkDecision(file('h1'), d).ok).toBe(false);
});

it('h2: pays only the lines that were fixed', () => {
  const d = ideal('h2');
  d.changes = [d.changes![0]!];
  expect(adjudicate(file('h2'), d)).toMatchObject({ result: 'partly_paid', recovered: 6440 });
});

it('h3: CQ on the therapist\'s own line, or on only one line, returns the claim', () => {
  const c = file('h3');
  for (const to of ['GP,CQ', 'GP,KX', 'GP,59']) expect(adjudicate(c, correction(c, 'modifiers', to))).toMatchObject({ result: 'rejected', recovered: 0 });
  const d = ideal('h3');
  d.changes = [d.changes![0]!];
  expect(adjudicate(c, d)).toMatchObject({ result: 'rejected', recovered: 0 });
});

it('h4: a strong case sent late is dismissed', () => {
  expect(adjudicate(file('h4'), everything(file('h4')))).toMatchObject({ result: 'dismissed', recovered: 0 });
});

it('h6: ten treatment days end on 06/22 and the report is inside seven days', () => {
  const rows = file('h6').docs.find((d) => d.id === 'attendance')!.text.split('\n').filter((r) => /^\d/.test(r));
  const seen = rows.filter((r) => r.includes('ARRIVED')).map((r) => r.slice(0, 10));
  expect(seen).toHaveLength(12);
  expect(seen[9]).toBe('06/22/2026');
  expect(rows.filter((r) => !r.includes('CLOSED'))[9]).toMatch(/^06\/15\/2026/);
});
