import { describe, expect, it } from 'vitest';
import {
  approveText, daysText, denialReasons, describeStep, findQuote, flagged, isAbout, layout, lockReason, modelName, numberProofs, outcomeOf, pickRun, pieces, type Row,
  changedFigure, sortRows, statementsOf, statusOf, tamper, totals, wasDenied, within, withStatementText,
} from '../app/clinic/view.ts';
import { checkDecision, money, quoteIn } from '../src/core/index.ts';
import type { CaseFile, CheckProblem, Decision, PayerDecision, Run } from '../src/core/types.ts';

const file: CaseFile = {
  id: 'x', title: 'Exercise denied', deniedOn: '2026-04-02', disputeBy: '2026-06-01', today: '2026-04-20',
  claim: {
    id: 'C-1', patient: { name: 'Test Person', dob: '1961-05-04', memberId: 'M9' }, payer: 'Harbor', provider: 'Clinic', submittedOn: '2026-03-06',
    lines: [{ line: 1, date: '2026-03-03', cpt: '97110', modifiers: ['GP'], units: 2, billed: 12400, paid: 0, adjustments: [{ group: 'CO', carc: '50', amount: 12400 }], remarks: [] }],
  },
  docs: [{ id: 'eval', kind: 'evaluation', title: 'Evaluation', date: '2026-02-10', text: 'ROM: R knee flexion\n   42 degrees \u2013 lacking 12.\nPatient\u2019s goal: stairs.' }],
};
const decision: Decision = {
  path: 'appeal', whyDenied: 'x', confidence: 'high',
  reasoning: [{ text: 'Flexion was 42 degrees.', citations: [{ docId: 'eval', quote: 'flexion 42 degrees' }] }],
  letter: {
    subject: 'Appeal', attachments: ['eval'],
    paragraphs: [
      { text: 'We request payment.', citations: [] },
      { text: 'Flexion was 42 degrees at first.', citations: [{ docId: 'eval', quote: 'flexion 42 degrees' }, { docId: 'eval', quote: "Patient's goal: stairs." }] },
    ],
  },
};
const paid = (result: PayerDecision['result'], recovered: number): PayerDecision => ({ result, recovered, explanation: '' });
const problem = (where: string, message = 'm', kind: CheckProblem['kind'] = 'unsupported_number'): CheckProblem => ({ where, kind, message });

describe('finding a quote', () => {
  const text = file.docs[0]!.text;
  it('looks past line breaks and typography, and returns the original characters', () => {
    const r = findQuote(text, 'flexion 42 degrees - lacking 12.')!;
    expect(text.slice(r.start, r.end)).toBe('flexion\n   42 degrees \u2013 lacking 12.');
    expect(findQuote(text, "Patient's goal")).not.toBeNull();
  });
  it('agrees with the checker about what is and is not there', () => {
    for (const q of ['flexion 42 degrees', 'flexion 24 degrees', 'FLEXION 42', 'goal: stairs', '']) {
      if (q) expect(findQuote(text, q) !== null).toBe(quoteIn(file.docs[0]!, q));
      else expect(findQuote(text, q)).toBeNull();
    }
  });
  it('does not find a number cut out of a longer one, and shows the whole one instead', () => {
    expect(findQuote('flexion 112 deg', '12 deg')).toBeNull();
    const both = 'flexion 112 deg, lacks 12 deg';
    expect(findQuote(both, '12 deg')).toEqual({ start: both.lastIndexOf('12 deg'), end: both.length });
  });
  it('survives characters that change length when straightened', () => {
    const odd = 'walked \u00bd mile \ufb01rst';
    const r = findQuote(odd, 'mile first')!;
    expect(odd.slice(r.start, r.end)).toBe('mile \ufb01rst');
  });
  it('splits overlapping marks without losing text', () => {
    const out = pieces('abcdef', [{ start: 1, end: 4, value: 1 }, { start: 3, end: 5, value: 2 }]);
    expect(out.map((p) => p.text).join('')).toBe('abcdef');
    expect(out.find((p) => p.text === 'd')!.marks).toEqual([1, 2]);
  });
});

describe('laying out chart text', () => {
  const long = 'S: The patient reports that the stairs at home are easier than last week, though still sore after';
  const text = `${long}\nwork. Pain 4/10.\nO: Flexion 98 deg.\n\nMEASURE      START     NOW\nFlexion      78 deg    112 deg\nEnd.`;
  it('flows long prose, keeps columns, and never drops a character', () => {
    const blocks = layout(text);
    expect(blocks.map((b) => [b.kind, text.slice(b.start, b.end)])).toEqual([
      ['prose', `${long}\nwork. Pain 4/10.`], ['prose', 'O: Flexion 98 deg.'], ['prose', ''],
      ['table', 'MEASURE      START     NOW\nFlexion      78 deg    112 deg'], ['prose', 'End.'],
    ]);
    expect(blocks.map((b) => text.slice(b.start, b.end)).join('\n')).toBe(text);
  });
  it('joins an indented continuation but starts afresh at a new entry', () => {
    const note = `   9:04-9:18  97140 (14 min)  ${'x'.repeat(60)}\n       Rot L 60 deg after.\n   9:19-9:34  97530 (15 min)  ${'y'.repeat(60)}\nA: Good.`;
    expect(layout(note).map((b) => note.slice(b.start, b.end).slice(0, 12))).toEqual(['   9:04-9:18', '   9:19-9:34', 'A: Good.']);
  });
  it('carries a quote across a block edge', () => {
    const r = findQuote(text, 'after work. Pain 4/10. O: Flexion')!;
    const shown = layout(text).flatMap((b) => within([{ ...r, value: 1 }], b).map((m) => text.slice(b.start + m.start, b.start + m.end)));
    expect(shown).toEqual(['after\nwork. Pain 4/10.', 'O: Flexion']);
  });
});

describe('editing a sentence', () => {
  it('the demonstration edit breaks the proof, marks the number, and undoing it restores approval', () => {
    const where = 'letter.paragraphs[1]';
    expect(checkDecision(file, decision).ok).toBe(true);
    const changed = tamper('Flexion was 42 degrees at first.')!;
    expect(changed).toBe('Flexion was 24 degrees at first.');
    const check = checkDecision(file, withStatementText(decision, where, changed));
    expect(check.ok).toBe(false);
    expect(check.problems.every((p) => isAbout(p, where))).toBe(true);
    expect(flagged(changed, check.problems).map((r) => changed.slice(r.start, r.end))).toEqual(['24 degrees']);
    expect(lockReason(check.problems, 'Dana Reyes')).toMatch(/1 problem/);
    expect(checkDecision(file, withStatementText(decision, where, 'Flexion was 42 degrees at first.')).ok).toBe(true);
  });
  it('prefers a plain measurement, then falls back to the last figure, then gives up', () => {
    expect(tamper('On 03/12/2026 flexion was 78 degrees.')).toBe('On 03/12/2026 flexion was 87 degrees.');
    expect(tamper('Seen July 14 for 38 minutes.')).toBe('Seen July 14 for 83 minutes.');
    expect(tamper('Seen July 14 at noon.', true)).toBeNull();
    expect(changedFigure('From 42 to 112 degrees', 'From 24 to 112 degrees')).toBe('42');
    expect(changedFigure('From 42', 'From 42')).toBeNull();
    expect(tamper('Paid under TH-26-0641.')).toBe('Paid under TH-26-0614.');
    expect(tamper('Paid $124.35')).toBe('Paid $124.53');
    for (const t of ['Flexion 44', 'No numbers', 'Grade 4']) expect(tamper(t)).toBeNull();
  });
  it('changes only the sentence named', () => {
    const next = withStatementText(decision, 'reasoning[0]', 'new');
    expect(next.reasoning[0]!.text).toBe('new');
    expect(next.letter).toEqual(decision.letter);
    expect(decision.reasoning[0]!.text).not.toBe('new');
  });
  it('does not confuse paragraph 1 with paragraph 10', () => {
    expect(isAbout(problem('letter.paragraphs[10]'), 'letter.paragraphs[1]')).toBe(false);
    expect(isAbout(problem('changes[0]'), 'changes[0].reason')).toBe(true);
  });
  it('does not mark a number inside a longer one', () => {
    expect(flagged('12 and 2', [problem('x', '"2" is not in the text cited')])).toEqual([{ start: 7, end: 8 }]);
  });
  it('marks the figure when its unit is written further on', () => {
    expect(flagged('from 87 to 112 degrees', [problem('x', '"87 degrees" is not in the text cited')])).toEqual([{ start: 5, end: 7 }]);
  });
  it('numbers a shared quote once, letter first', () => {
    const proofs = numberProofs(statementsOf(decision));
    expect(proofs.map((p) => p.n)).toEqual([1, 2]);
    expect(proofs[0]!.usedBy).toEqual(['letter.paragraphs[1]', 'reasoning[0]']);
  });
});

describe('signing', () => {
  it('needs both proof and a name', () => {
    expect(lockReason([], ' ')).toBe('Type your name to sign.');
    expect(lockReason([], 'Dana Reyes')).toBeNull();
    expect(lockReason([problem('a'), problem('b')], 'Dana Reyes')).toMatch(/2 problems/);
  });
  it('says what will really happen', () => {
    expect(approveText(decision)).toBe('Sign and send the appeal');
    expect(approveText({ ...decision, path: 'write_off' })).toBe('Sign and write it off');
    expect(approveText({ ...decision, path: 'need_info', request: { to: 'front_desk', question: '', why: '' } })).toBe('Sign and ask the front desk');
  });
});

describe('results', () => {
  it('only shows the denial overturned when money was paid', () => {
    expect(outcomeOf('appeal', paid('paid', 12400), money)).toMatchObject({ overturned: true, tone: 'paid' });
    expect(outcomeOf('appeal', paid('paid', 0), money).overturned).toBe(false);
    for (const r of ['upheld', 'rejected', 'dismissed', 'not_submitted'] as const) expect(outcomeOf('appeal', paid(r, 0), money).overturned).toBe(false);
    expect(outcomeOf('write_off', paid('not_submitted', 0), money).stamp).toBe('Written off');
  });
  it('gives each case one status', () => {
    expect(statusOf(null, null)).toBe('unworked');
    expect(statusOf('appeal', null)).toBe('review');
    expect(statusOf('need_info', paid('not_submitted', 0))).toBe('waiting');
    expect(statusOf('corrected_claim', paid('partly_paid', 1))).toBe('part_won');
    expect(statusOf('appeal', paid('dismissed', 0))).toBe('lost');
  });
});

describe('the worklist', () => {
  const row = (id: string, denied: number, days: number, status: Row['status'] = 'review', recovered = 0): Row => ({ id, denied, days, status, recovered });
  it('puts what is due soon first, then money, then late claims, then decided ones', () => {
    const rows = [row('decided', 99900, 1, 'won', 99900), row('late', 90000, -1), row('waiting', 95000, 3, 'waiting'), row('small', 100, 60), row('big', 50000, 90), row('soon', 200, 14), row('sooner', 100, 0)];
    expect(sortRows(rows).map((r) => r.id)).toEqual(['sooner', 'soon', 'big', 'small', 'late', 'waiting', 'decided']);
  });
  it('counts decided claims out of the money in dispute, but not claims waiting for an answer', () => {
    expect(totals([row('a', 100, 5), row('b', 200, 5, 'lost'), row('c', 300, 5, 'won', 250), row('d', 400, 5, 'waiting')]))
      .toEqual({ atStake: 500, open: 1, waiting: 1, recovered: 250, closed: 2 });
  });
  it('names only real denials, never paid lines or the patient share', () => {
    const line = file.claim.lines[0]!;
    const with_ = (group: string, carc: string) => ({ ...line, adjustments: [{ group, carc, amount: 100 }] });
    expect(denialReasons({ ...file.claim, lines: [with_('CO', '45'), with_('PR', '1'), with_('CO', '197'), with_('CO', '197'), { ...line, adjustments: [] }] }))
      .toBe('No authorization on record');
    const whole = { ...file.claim, lines: [], status: '4', charged: 9000, adjustments: [{ group: 'CO', carc: '29', amount: 9000 }], remarks: [] };
    expect(denialReasons(whole)).toBe('Filed after the time limit');
    expect(denialReasons({ ...whole, adjustments: [] })).toBe('The file gives no reason');
    expect(wasDenied({ ...whole, adjustments: [] }, 0)).toBe(true);
    expect(wasDenied(file.claim, 0)).toBe(false);
  });
  it('words deadlines plainly', () => {
    expect([daysText(1), daysText(9), daysText(0), daysText(-1)]).toEqual(['1 day left', '9 days left', 'Last day is today', '1 day too late']);
  });
});

describe('recorded runs', () => {
  it('names Claude models plainly', () => {
    expect(modelName('claude-haiku-5-5')).toBe('Claude Haiku 5.5');
    expect(modelName('gemini-3-pro')).toBe('gemini-3-pro');
  });
  const run = (strategy: string, trial: number, d: Decision | null = decision): Run => ({
    schema: 1, caseId: 'x', strategy, trial, recordedAt: '', steps: [], decision: d, check: null, payer: paid('upheld', 0), correctPath: false,
    usage: { model: 'm', costUsd: 0, inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, wallMs: 0 },
  });
  it('shows haiku trial 1 by default, whether or not it did well, and never the baseline', () => {
    expect(pickRun([run('opus', 1), run('haiku', 2), run('baseline', 1), run('haiku', 1)], 'x')).toMatchObject({ strategy: 'haiku', trial: 1 });
    expect(pickRun([run('haiku', 1, null), run('haiku', 2)], 'x')).toMatchObject({ trial: 2 });
    expect(pickRun([run('baseline', 1)], 'x')).toBeNull();
  });
  it('does not describe a failed step as a success', () => {
    const step = { at: 0, args: {}, ok: false, output: 'Not recorded: the fact check found 1 problem(s).\n- letter.paragraphs[1]: "24" is not in the text.' };
    expect(describeStep({ ...step, tool: 'submit_decision' }, file)).toMatchObject({ kind: 'fixed', detail: ['"24" is not in the text.'] });
    expect(describeStep({ ...step, ok: true, tool: 'check_draft' }, file).kind).toBe('fixed');
    expect(describeStep({ ...step, tool: 'something_new' }, file).title).toBe('Used something_new');
  });
});
