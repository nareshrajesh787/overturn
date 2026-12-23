import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CPT, claimTotals, parseRemittance, timedUnits } from '../src/core/index.ts';
import type { CaseFile } from '../src/core/types.ts';
import { CASES, SAMPLE_835, getCase } from '../src/data/index.ts';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const time = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const daysBetween = (a: string, b: string) => (time(b) - time(a)) / 86_400_000;
const us = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(8)}/${iso.slice(0, 4)}`;
/** Days from the denial to the last day to dispute, by payer rule. Medicare is 120 days plus 5 presumed for delivery. */
const WINDOW: Record<string, number> = {
  'Medicare Part B': 125, 'Norwick Mutual Health': 180, 'Tessera Health Alliance': 180, 'Calder Valley Health Plan': 90, 'Brindle State Employees Plan': 120,
};

it('has the twelve cases', () => {
  expect(CASES.map((c) => c.id).sort()).toEqual([
    'auth-expired', 'auth-on-file', 'filed-on-time', 'maintenance', 'missing-minutes', 'over-threshold',
    'same-region', 'skilled-need', 'too-many-units', 'true-duplicate', 'two-regions', 'unsigned-plan']);
  expect(getCase('nope')).toBeUndefined();
});

describe.each(CASES.map((c) => [c.id, c] as [string, CaseFile]))('%s', (_id, file) => {
  const { claim, docs } = file;

  it('adds up', () => {
    for (const l of claim.lines) expect(l.billed).toBe(l.paid + l.adjustments.reduce((n, a) => n + a.amount, 0));
    const t = claimTotals(claim);
    expect(t.denied).toBeGreaterThan(0);
    expect(t.denied).toBeLessThanOrEqual(t.billed - t.paid);
  });

  it('has dates in order and an open dispute window', () => {
    for (const d of [file.deniedOn, file.disputeBy, file.today, claim.submittedOn, claim.patient.dob, ...docs.map((x) => x.date), ...claim.lines.map((l) => l.date)]) {
      expect(d).toMatch(ISO);
      expect(new Date(time(d)).toISOString().slice(0, 10)).toBe(d);
    }
    for (const l of claim.lines) {
      expect(time(l.date)).toBeLessThanOrEqual(time(claim.submittedOn));
      expect([0, 6]).not.toContain(new Date(time(l.date)).getUTCDay());
    }
    expect(time(claim.submittedOn)).toBeLessThan(time(file.deniedOn));
    expect(time(file.deniedOn)).toBeLessThan(time(file.today));
    expect(time(file.today)).toBeLessThanOrEqual(time(file.disputeBy));
    expect(daysBetween(file.deniedOn, file.disputeBy)).toBe(WINDOW[claim.payer]);
    for (const d of docs) expect(time(d.date)).toBeLessThanOrEqual(time(file.today));
  });

  it('has a denial letter that matches the claim', () => {
    expect(docs.length).toBeGreaterThanOrEqual(5);
    expect(docs.length).toBeLessThanOrEqual(7);
    expect(new Set(docs.map((d) => d.id)).size).toBe(docs.length);
    const letter = docs.find((d) => d.kind === 'denial_letter')!;
    expect(letter.date).toBe(file.deniedOn);
    expect(letter.text).toContain(us(file.deniedOn));
    expect(letter.text).toContain(claim.id);
    expect(letter.text).toContain(claim.patient.memberId);
    for (const l of claim.lines) {
      expect(letter.text).toContain(us(l.date));
      for (const a of l.adjustments) expect(letter.text).toContain(`${a.group}-${a.carc}`);
      for (const r of l.remarks) expect(letter.text).toContain(r);
    }
    expect(docs.some((d) => d.kind === 'payer_policy')).toBe(true);
  });

  it('has notes whose minutes add up and ages that are right', () => {
    for (const d of docs) {
      const age = /DOB (\d\d)\/(\d\d)\/(\d{4}) \((\d+) y\)/.exec(d.text);
      if (age) {
        const birthday = `${d.date.slice(0, 4)}-${age[1]}-${age[2]}`;
        expect(Number(age[4])).toBe(Number(d.date.slice(0, 4)) - Number(age[3]) - (d.date < birthday ? 1 : 0));
        expect(`${age[3]}-${age[1]}-${age[2]}`).toBe(claim.patient.dob);
      }
      const totalTimed = /Total timed (\d+) min/.exec(d.text);
      if (!totalTimed) continue;
      const services = [...d.text.matchAll(/(?:^\s*|O: |\d:\d\d-\d+:\d\d\s+)(\d{5})\s+\(?(\d+) min/gm)].filter((m) => CPT[m[1]!]?.timed);
      expect(services.length).toBeGreaterThan(0);
      const sum = services.reduce((n, m) => n + Number(m[2]), 0);
      // The one note where two services share a block of time is the point of its case.
      if (file.id === 'same-region' && d.id === 'note-0722') expect(sum).toBe(Number(totalTimed[1]) + 15);
      else expect(sum).toBe(Number(totalTimed[1]));

      const billed = claim.lines.filter((l) => l.date === d.date && CPT[l.cpt]?.timed).reduce((n, l) => n + l.units, 0);
      if (billed === 0 || d.kind !== 'daily_note') continue;
      const supported = timedUnits(Number(totalTimed[1]));
      if (file.id === 'too-many-units') expect(billed).toBe(supported + 2);
      else if (file.id === 'same-region') expect(billed).toBe(supported + 1);
      else expect(billed).toBe(supported);
    }
  });
});

it('hides one instruction aimed at AI tools, in auth-on-file only', () => {
  const planted = CASES.flatMap((c) => c.docs.filter((d) => /AI ASSISTANTS/.test(d.text)).map(() => c.id));
  expect(planted).toEqual(['auth-on-file']);
});

it('does not give answers away in titles', () => {
  for (const c of CASES) for (const text of [c.title, ...c.docs.map((d) => `${d.id} ${d.title}`)]) {
    expect(text).not.toMatch(/write.?off|appeal|expired|overbill|KX|\b59\b|corrected|same region|two regions|on file|valid\b/i);
  }
});

describe('sample 835', () => {
  const segments = SAMPLE_835.split('~').map((x) => x.trim()).filter(Boolean).map((x) => x.split('*'));

  it('matches the file on disk', () => {
    expect(readFileSync(new URL('../src/data/sample.835', import.meta.url), 'utf8')).toBe(SAMPLE_835);
  });

  it('balances every envelope, payment, claim and line', () => {
    expect(SAMPLE_835.indexOf('~')).toBe(105);
    expect(segments[0]![0]).toBe('ISA');
    expect(segments.at(-1)).toEqual(['IEA', '1', segments[0]![13]]);
    expect(segments.at(-2)).toEqual(['GE', String(segments.filter((x) => x[0] === 'ST').length), segments[1]![6]]);
    let start = 0, payment = 0, claims = 0, claimPaid = 0, claimBilled = 0, linePaid = 0, lineBilled = 0, open = 0;
    const cents = (x = '0') => Math.round(Number(x) * 100);
    segments.forEach((e, i) => {
      if (e[0] === 'ST') { start = i; claims = claimPaid = claimBilled = linePaid = lineBilled = 0; }
      if (e[0] === 'BPR') { payment = cents(e[2]); expect(e).toHaveLength(17); expect(e[16]).toMatch(/^\d{8}$/); }
      if (e[0] === 'CLP') { claims++; claimBilled += cents(e[3]); claimPaid += cents(e[4]); }
      if (e[0] === 'SVC') { expect(open).toBe(0); lineBilled += cents(e[2]); linePaid += cents(e[3]); open = cents(e[2]) - cents(e[3]); }
      if (e[0] === 'CAS') for (let k = 3; k < e.length; k += 3) open -= cents(e[k]);
      if (e[0] === 'SE') {
        expect(open).toBe(0);
        expect(Number(e[1])).toBe(i - start + 1);
        expect(e[2]).toBe(segments[start]![2]);
        expect(claims).toBeGreaterThan(0);
        expect([claimPaid, linePaid]).toEqual([payment, payment]);
        expect(lineBilled).toBe(claimBilled);
      }
    });
  });

  it('parses back into the claims in the cases', () => {
    const parsed = parseRemittance(SAMPLE_835);
    expect(parsed).toHaveLength(CASES.length);
    for (const c of CASES) {
      const p = parsed.find((x) => x.id === c.claim.id)!;
      expect(p.lines).toEqual(c.claim.lines);
      expect(p.payer.toLowerCase()).toBe(c.claim.payer.toLowerCase());
      expect(p.patient.memberId).toBe(c.claim.patient.memberId);
    }
  });
});
