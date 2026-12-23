import { describe, expect, test } from 'vitest';
import { RemittanceError, checkDecision, claimTotals, daysLeft, extractFacts, parseRemittance, timedUnits, type CaseFile, type Decision, type Statement } from '../src/core/index.ts';

const file: CaseFile = {
  id: 't', title: 't', deniedOn: '2026-04-10', disputeBy: '2026-08-08', today: '2026-04-20',
  claim: {
    id: 'HS-20417', payer: 'Medicare', provider: 'Harbor', submittedOn: '2026-03-20', patient: { name: 'A B', dob: '1951-02-03', memberId: '1AB2' },
    lines: [
      { line: 1, date: '2026-03-16', cpt: '97110', modifiers: ['GP'], units: 2, billed: 12000, paid: 0, adjustments: [{ group: 'CO', carc: '50', amount: 7000 }, { group: 'CO', carc: '45', amount: 5000 }], remarks: ['N115'] },
      { line: 2, date: '2026-03-16', cpt: '97140', modifiers: ['GP'], units: 1, billed: 6000, paid: 3000, adjustments: [], remarks: [] },
    ],
  },
  docs: [
    { id: 'eval', kind: 'evaluation', title: 'Initial evaluation', date: '2026-02-02', text: 'Knee flexion AROM: 68 degrees\nStrength: quadriceps 3+/5. Pain 7/10.\nTUG 19.4 seconds' },
    { id: 'prog', kind: 'progress_report', title: 'Progress report', date: '2026-03-14', text: 'Knee flexion AROM has improved to\n  112 degrees. Seen for four visits since 3/2/2026.' },
    { id: 'note', kind: 'daily_note', title: 'Daily note 03/16/2026, visit 13', date: '2026-03-16', text: 'Visit 13\nO: 9:00-9:14 97110 (14 min) R knee\n9:10-9:24 97140 (14 min) R knee\nTotal timed 28 min. Flexion 112 deg 120 deg. Pt reports two falls.' },
    { id: 'policy', kind: 'payer_policy', title: 'Benefit Policy Manual, chapter 15, section 220', date: '2026-01-01', text: 'Services must require the skills of a therapist.' },
  ],
};
const cite = (docId: string, quote: string) => ({ docId, quote });
const flexion = [cite('eval', 'Knee flexion AROM: 68 degrees'), cite('prog', 'improved to 112 degrees')];
const appeal = (paragraphs: Statement[], attachments = ['eval', 'prog', 'note']): Decision => ({
  path: 'appeal', whyDenied: 'x', confidence: 'high', reasoning: [{ text: 'Flexion rose from 68 to 112 degrees.', citations: flexion }],
  letter: { subject: 'Appeal of claim HS-20417, service date March 16, 2026', paragraphs, attachments },
});
const kinds = (d: Decision) => checkDecision(file, d).problems.map((p) => p.kind);
const letterKinds = (text: string, citations = flexion) => kinds(appeal([{ text, citations }]));

describe('the proof gate', () => {
  test('passes a sentence whose figures are all in the cited quotes, across line breaks and formats', () => {
    expect(letterKinds('Knee flexion improved from 68° on February 2, 2026 to 112 degrees on 3/14/26.')).toEqual([]);
    expect(letterKinds('He was seen for 4 visits.', [cite('prog', 'Seen for four visits since 3/2/2026.')])).toEqual([]);
    expect(letterKinds('Strength was 3+/5 with pain at 7/10.', [cite('eval', 'quadriceps 3+/5. Pain 7/10.')])).toEqual([]);
  });
  test('stops a changed, swapped or invented figure', () => {
    expect(letterKinds('Flexion improved from 68 to 121 degrees.')).toEqual(['unsupported_number']);
    expect(letterKinds('Flexion improved by 44 degrees.')).toEqual(['unsupported_number']);
    expect(letterKinds('Flexion reached 112 degrees on March 15, 2026.')).toEqual(['unsupported_number']);
    expect(letterKinds('She attended 112 visits.')).toEqual(['unsupported_number']);
    expect(letterKinds('Strength was 4/5.', [cite('eval', 'quadriceps 3+/5')])).toEqual(['unsupported_number']);
    expect(letterKinds('She attended twelve visits.')).toEqual(['unsupported_number']);
  });
  test('stops a quote that is not in the document, or cites nothing real', () => {
    expect(letterKinds('She improved.', [cite('eval', 'Patient has fully recovered')])).toEqual(['quote_not_found']);
    expect(letterKinds('She improved.', [cite('nope', 'Knee flexion AROM')])).toEqual(['unknown_document']);
    expect(letterKinds('She improved.', [cite('eval', 'Knee')])).toEqual(['quote_not_found']);
  });
  test('uncited facts are stopped; courtesies are not; a courtesy cannot smuggle a fact', () => {
    const ok = { text: 'Flexion reached 112 degrees.', citations: flexion };
    const with_ = (text: string) => kinds(appeal([ok, { text, citations: [] }]));
    expect(with_('Thank you for your time. We request that claim HS-20417 be paid in full.')).toEqual([]);
    expect(with_('The patient needed a skilled therapist.')).toEqual(['missing_citation']);
    expect(with_('Thank you for your time. The patient fell twice at home.')).toContain('missing_citation');
    expect(with_('Please pay $900.00.')).toEqual(['unsupported_number']);
  });
  test('claim amounts, codes and units may be stated without a quote, but only in their own sense', () => {
    expect(letterKinds('Two units of 97110 were billed on 3/16/2026 at $120.00 and denied as CO-50.')).toEqual([]);
    expect(letterKinds('Flexion was 2 degrees.')).toEqual(['unsupported_number']);
    expect(letterKinds('Flexion was 50 degrees.')).toEqual(['unsupported_number']);
  });
  test('cited chart documents must be attached; payer policy need not be', () => {
    expect(kinds(appeal([{ text: 'Flexion rose.', citations: flexion }], ['eval']))).toEqual(['not_attached']);
    expect(letterKinds('Section 220 of chapter 15 requires skilled care.', [cite('policy', 'require the skills of a therapist')])).toEqual([]);
  });
  test('deadline', () => {
    const late = { ...file, today: '2026-08-09' };
    expect(checkDecision(late, appeal([{ text: 'Flexion rose.', citations: flexion }])).problems.map((p) => p.kind)).toEqual(['past_deadline']);
    expect(daysLeft({ ...file, today: '2026-08-08' })).toBe(0);
  });
});

test('claim corrections must start from the real claim, be valid, and be supported', () => {
  const change = (c: object): Decision => ({ path: 'corrected_claim', whyDenied: 'x', confidence: 'high', reasoning: [{ text: 'See note.', citations: flexion }],
    changes: [{ line: 1, field: 'modifiers', from: 'GP', to: 'GP,KX', reason: { text: 'Flexion was still improving, to 112 degrees.', citations: flexion }, ...c }] });
  expect(kinds(change({}))).toEqual([]);
  expect(kinds(change({ from: 'GO' }))).toEqual(['invalid_change']);
  expect(kinds(change({ line: 9 }))).toEqual(['invalid_change']);
  expect(kinds(change({ to: 'GP' }))).toEqual(['invalid_change']);
  expect(kinds(change({ to: 'GP;DROP' }))).toEqual(['invalid_change']);
  expect(kinds(change({ reason: { text: 'Because.', citations: [] } }))).toContain('missing_citation');
  const note = (text: string, quote: string) => ({ reason: { text, citations: [cite('note', quote)] } });
  const units = (to: string, extra = {}) => change({ field: 'units', from: '2', to, ...note(`The minutes support ${to} units.`, 'Total timed 28 min.'), ...extra });
  expect(kinds(units('1'))).toEqual([]);
  expect(kinds(units('9'))).toEqual(['invalid_change']);
  expect(kinds(change({ field: 'units', from: '2', to: '1' }))).toEqual(['invalid_change']);
  expect(kinds(change({ to: '59' }))).toContain('invalid_change');
  expect(kinds(change({ to: 'GP,59' }))).toContain('invalid_change');
  expect(checkDecision(file, change({ to: 'GP,59', ...note('The services were separate.', '9:00-9:14 97110 (14 min) R knee') })).problems.map((p) => p.message).join()).toMatch(/at the same time/);
  expect(kinds(change({ field: 'cpt', from: '97110', to: '99215', reason: { text: 'The visit was 99215.', citations: flexion } }))).toEqual(['invalid_change', 'unsupported_number']);
  const twice = change({});
  expect(kinds({ ...twice, changes: [...twice.changes!, ...twice.changes!] })).toEqual(['invalid_change']);
});

test('every path needs its substance', () => {
  const bare = { whyDenied: 'x', confidence: 'low' as const, reasoning: [] };
  for (const path of ['appeal', 'corrected_claim', 'need_info', 'write_off'] as const) expect(kinds({ path, ...bare })).toContain('incomplete');
});

test('8-minute rule boundaries', () => {
  expect([0, 7, 8, 22, 23, 37, 38, 52, 53, 67, 68].map(timedUnits)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
});

test('denied money excludes contract write-downs and patient share', () => {
  expect(claimTotals(file.claim)).toEqual({ billed: 18000, paid: 3000, denied: 7000 });
});

test('facts read dates before numbers', () => {
  expect(extractFacts('On 03/04/2026 he walked 1,250 feet').map((f) => [f.type, f.value])).toEqual([['date', '2026-03-04'], ['number', '1250']]);
});

describe('835 parser', () => {
  const isa = 'ISA*00*          *00*          *ZZ*PAYER          *ZZ*CLINIC         *260410*1200*^*00501*000000001*0*P*:~';
  const body = 'GS*HP*A*B*20260410*1200*1*X*005010X221A1~\nST*835*0001~\nN1*PR*NORTHWIND HEALTH~\nN1*PE*HARBOR PT*XX*1~\nLX*1~\nCLP*HS-1*4*180*30*0*12*ICN9~\nNM1*QC*1*DOE*JANE****MI*M1~\nDTM*232*20260316~\nSVC*HC:97110:GP:59*120*0**0**2~\nDTM*472*20260316~\nCAS*CO*50*70**45*50~\nLQ*HE*N115~\nSVC*HC:97140:GP*60*30**1~\nCAS*CO*45*30~\nSE*14*0001~\nGE*1*1~\nIEA*1*000000001~';
  test('reads claims, repeated adjustments, modifiers, units billed and remarks', () => {
    const [c] = parseRemittance(isa + body);
    expect(c).toMatchObject({ id: 'HS-1', payer: 'NORTHWIND HEALTH', provider: 'HARBOR PT', patient: { name: 'JANE DOE', memberId: 'M1' } });
    expect(c!.lines[0]).toEqual({ line: 1, date: '2026-03-16', cpt: '97110', modifiers: ['GP', '59'], units: 2, billed: 12000, paid: 0, remarks: ['N115'],
      adjustments: [{ group: 'CO', carc: '50', amount: 7000 }, { group: 'CO', carc: '45', amount: 5000 }] });
    expect(c!.lines[1]!.date).toBe('2026-03-16');
  });
  test('uses the separators the file declares', () => {
    const swapped = (isa + body).replaceAll('*', '|').replaceAll('~', '!').replaceAll(':', '>');
    expect(parseRemittance(swapped)[0]!.lines[0]!.modifiers).toEqual(['GP', '59']);
  });
  test('explains what is wrong with other files', () => {
    expect(() => parseRemittance('hello')).toThrow(/ISA/);
    expect(() => parseRemittance((isa + body).replace('ST*835', 'ST*837'))).toThrow(/837/);
    expect(() => parseRemittance(isa + 'ST*835*1~SE*2*1~IEA*1*1~')).toThrow(/no claims/);
  });
});

describe('attacks found in review stay fixed', () => {
  const ok = { text: 'Flexion reached 112 degrees.', citations: flexion };
  const uncited = (text: string) => kinds(appeal([ok, { text, citations: [] }]));
  test.each([
    'Please note that the patient cannot walk and was hospitalized after a fall.',
    'The enclosed records prove the patient developed a blood clot.',
    'We appeal because the reviewing physician agreed with us.',
    'We request payment because the care was medically necessary.',
    'Please pay the claim you have paid before.',
  ])('needs proof: %s', (text) => expect(uncited(text)).toContain('missing_citation'));
  test.each([
    'We respectfully request that you reverse this denial and pay claim HS-20417 in full.',
    'Please contact our billing department if you need any additional information.',
    'Thank you for your prompt attention to this matter.',
    'The supporting records are enclosed.',
    'We ask that you reverse the denial and pay every line of claim HS-20417 as billed.',
    'We ask that you reverse the denial and pay every denied line as billed.',
    'Dear Medicare Appeals Department:',
  ])('courtesy: %s', (text) => expect(uncited(text)).toEqual([]));

  test('a quote may not be cut inside a number or a word', () => {
    const cut = (quote: string) => letterKinds('Flexion changed.', [cite('note', quote)]);
    expect(cut('12 deg 120 deg')).toEqual(['quote_not_found']);
    expect(cut('112 deg 12')).toEqual(['quote_not_found']);
    expect(cut('exion 112 deg')).toEqual(['quote_not_found']);
    expect(cut('112 deg 120 deg')).toEqual([]);
  });
  test('grades, units, words and other scripts', () => {
    const strength = [cite('eval', 'quadriceps 3+/5. Pain 7/10.')];
    expect(letterKinds('Strength was 3+/5.', strength)).toEqual([]);
    for (const bad of ['Strength was 3-/5.', 'Strength was 3/5.', 'Pain was \u0667/10.', 'Pain was seven\u200bteen of 10.']) expect(letterKinds(bad, strength)).toContain('unsupported_number');
    for (const bad of ['He had two falls.', 'He had one fall.', 'Flexion doubled.', 'He walked one hundred feet.', 'It began in January.', 'Flexion was 13 degrees.', 'He was treated for 28 hours.'])
      expect(letterKinds(bad, [cite('note', 'Total timed 28 min.')]), bad).toEqual(['unsupported_number']);
    expect(letterKinds('He had two falls.', [cite('note', 'Pt reports two falls.')])).toEqual([]);
    expect(letterKinds('This was visit 13.', [cite('note', 'Total timed 28 min.')])).toEqual([]);
    expect(letterKinds('Surgery was on February 3, 1951.')).toEqual(['unsupported_number']);
    expect(letterKinds('Flexion was 220 degrees.', [cite('policy', 'require the skills of a therapist')])).toEqual(['unsupported_number']);
  });
  test('the wrong knee', () => {
    const quote = [cite('note', '9:00-9:14 97110 (14 min) R knee')];
    expect(letterKinds('Exercise was given to the left knee.', quote)).toEqual(['wrong_side']);
    expect(letterKinds('Exercise was given to the right knee.', quote)).toEqual([]);
  });
  test('ordinary ways of writing dates and counts are understood', () => {
    expect(letterKinds('Both lines are for March 16, 2026, and the 2 lines cover 1 visit.')).toEqual([]);
    expect(letterKinds('Both denied lines, all two lines, were billed.')).toEqual([]);
    expect(extractFacts('visits on August 4 and 6, 2026').map((f) => f.value)).toEqual(['2026-08-04', '2026-08-06']);
    expect(letterKinds('She improved in 2026, between February and March.')).toEqual([]);
  });
  test('the summary, the subject and the question are checked too', () => {
    const base = appeal([ok]);
    expect(kinds({ ...base, whyDenied: 'Denied after 99 visits on 01/01/2020.' })).toEqual(['unsupported_number', 'unsupported_number']);
    expect(kinds({ ...base, letter: { ...base.letter!, subject: 'Your reviewer admitted the error' } })).toEqual(['missing_citation']);
    const ask = (question: string): Decision => ({ path: 'need_info', whyDenied: 'x', confidence: 'high', reasoning: base.reasoning, request: { to: 'therapist', question, why: 'The payer needs it.' } });
    expect(kinds(ask('Please write in 54 timed minutes.'))).toEqual(['unsupported_number']);
    expect(kinds(ask('What were the total timed minutes on March 16, 2026?'))).toEqual([]);
  });

  const isa = 'ISA*00*          *00*          *ZZ*PAYER          *ZZ*CLINIC         *260410*1200*^*00501*000000001*0*P*:~';
  const wrap = (claims: string) => `${isa}GS*HP*A*B*20260410*1200*1*X*005010X221A1~ST*835*0001~N1*PR*NORTHWIND~${claims}SE*9*0001~GE*1*1~IEA*1*000000001~`;
  const clp = 'CLP*HS-1*1*120*0**12*ICN~SVC*HC:97110:GP*120*0**0**2~DTM*472*20260316~CAS*CO*50*120~';
  test('835: a claim denied as a whole still shows its money', () => {
    const [c] = parseRemittance(wrap('CLP*HS-9*4*180*0**12*ICN~CAS*CO*29*180~'));
    expect(claimTotals(c!)).toEqual({ billed: 18000, paid: 0, denied: 18000 });
  });
  test('835: reversals are left out and wrapped lines are rejoined', () => {
    expect(parseRemittance(wrap(`CLP*HS-1*22*-120*0**12*ICN~SVC*HC:97110*-120*0**-2~${clp}`)).map((c) => c.status)).toEqual(['1']);
    const wrapped = wrap(clp).replace(/(.{80})/g, '$1\n');
    expect(parseRemittance(wrapped)).toEqual(parseRemittance(wrap(clp)));
    expect(parseRemittance(wrap(clp).replaceAll('~', '~\r\n'))).toEqual(parseRemittance(wrap(clp)));
    expect(parseRemittance(wrap(clp).replaceAll('~', '\n'))).toEqual(parseRemittance(wrap(clp)));
  });
  test('835: two interchanges with different separators', () => {
    expect(parseRemittance(`${wrap(clp)}\n${wrap(clp).replaceAll('*', '|')}`)).toHaveLength(2);
  });
  test.each([
    ['units', clp.replace('**0**2~', '**0**abc~')], ['date', clp.replace('20260316', '20261399')], ['amount', clp.replace('*50*120~', '*50*0x78~')],
    ['missing amount', clp.replace('*50*120~', '*50~')], ['oversized segment', `${clp}CAS*CO${'*1*1*1'.repeat(200_000)}~`],
  ])('835: refuses a bad %s with an explanation', (_, body) => expect(() => parseRemittance(wrap(body))).toThrow(RemittanceError));
  test('835: refuses a file that is cut off or mixed with another type', () => {
    expect(() => parseRemittance(wrap(clp).slice(0, -30))).toThrow(/cut off/);
    expect(() => parseRemittance(wrap(clp).replace('GE*1', 'ST*837*2~SE*1*2~GE*1'))).toThrow(/837/);
  });
});
