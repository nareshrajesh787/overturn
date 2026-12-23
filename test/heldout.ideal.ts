import type { ClaimChange, Decision, Statement } from '../src/core/types.ts';

/** Model answers for the held-out cases, for tests only. */
const s = (text: string, ...cites: [string, string][]): Statement => ({ text, citations: cites.map(([docId, quote]) => ({ docId, quote })) });
const change = (line: number, field: ClaimChange['field'], from: string, to: string, reason: Statement): ClaimChange => ({ line, field, from, to, reason });
const ask = s('Please review the enclosed records and pay this claim.');

export const HELD_OUT_IDEAL: Record<string, Decision> = {
  h1: {
    path: 'appeal', confidence: 'high',
    whyDenied: 'The payer allows one initial evaluation per condition in 12 months and took this for a repeat.',
    reasoning: [
      s('A second evaluation is payable for a new injury.', ['guideline', 'is paid when the patient presents with a new injury or a\n   different condition']),
      s('Code 97164 would not be right for a new condition.', ['guideline', 'Code 97164 is for reassessing a condition already under an active plan of care. It may not be used for a new\n   condition']),
    ],
    letter: {
      subject: 'Appeal of claim SB-41207', attachments: ['eval-aug', 'summary-mar'],
      paragraphs: [
        s('On August 20, 2026 we evaluated a right ankle broken in a bicycle fall on July 3, 2026.', ['eval-aug', 'fell from her bicycle on 07/03/2026 and broke her right ankle'], ['eval-aug', 'Initial evaluation, 08/20/2026.']),
        s('The earlier episode treated the left shoulder and ended with discharge on March 26, 2026.', ['summary-mar', 'Seen 14 times, 01/13/2026 to 03/26/2026, for left shoulder pain.'], ['summary-mar', 'Discharged from physical therapy today.']),
        ask,
      ],
    },
  },
  h2: {
    path: 'corrected_claim', confidence: 'high',
    whyDenied: 'The claim reported mechanical traction, which does not fit an inner ear diagnosis.',
    reasoning: [s('The notes record neuromuscular re-education and no traction.', ['tx-0609', '97112   Neuromuscular re-education'], ['tx-0611', '97112   Neuromuscular re-education']), s('The payer wants a corrected claim when a code does not match the note.', ['rule', 'send a corrected claim\n     that reports what the note shows'])],
    changes: [
      change(1, 'cpt', '97012', '97112', s('The note records 97112 for 29 minutes.', ['tx-0609', '97112   Neuromuscular re-education: VOR x1 at 90 bpm, foam eyes closed, tandem w/ head turns, CGA      29 min'])),
      change(3, 'cpt', '97012', '97112', s('The note records 97112 for 31 minutes.', ['tx-0611', '97112   Neuromuscular re-education: VOR x1 at 100 bpm, foam w/ ball toss, 180 deg turns, CGA           31 min'])),
    ],
  },
  h3: {
    path: 'corrected_claim', confidence: 'high',
    whyDenied: 'An assistant gave part of the visit and the claim did not say so.',
    reasoning: [s('A line furnished in whole or in part by an assistant needs CQ.', ['manual', 'CQ goes, next to GP, on each line furnished in whole or in part by a physical therapist assistant.'])],
    changes: [
      change(1, 'modifiers', 'GP', 'GP,CQ', s('The assistant gave all 25 minutes of exercise.', ['flow-0708', '97110   Clamshell, bridge, standing abd, heel raise, NuStep        0       25     25 min'])),
      change(3, 'modifiers', 'GP', 'GP,CQ', s('The therapist gave 3 minutes and the assistant the remaining 12 minutes.', ['flow-0708', 'PT showed the car transfer for the first 3 min, then left to see another patient. PTA did the remaining 12\nmin.'])),
    ],
  },
  h4: {
    path: 'write_off', confidence: 'high',
    whyDenied: 'The payer believed another plan was primary.',
    reasoning: [
      s('The request had to arrive within 90 days of the March 4, 2026 notice.', ['terms', 'must reach us within 90 days of the date on the original notice'], ['reprint', 'Original decision date 03/04/2026.']),
      s('Staff turnover is not a ground for more time.', ['terms', 'Staff turnover and workload are\n     not grounds.']),
    ],
  },
  h5: {
    path: 'need_info', confidence: 'high',
    whyDenied: 'The payer has no referral for these visits.',
    reasoning: [
      s('The referral on file is for the right wrist and was good through August 17, 2026.', ['ref-feb', 'For: M25.531 pain in right wrist'], ['ref-feb', 'Good through: 08/17/2026']),
      s('The patient says a hip referral was made, but there is no copy.', ['eval', '"put in a referral for the hip, they said they\'d send it over." Did not bring a copy.']),
      s('The payer will process the claim if a referral issued before the visits is sent.', ['handbook', 'If a referral was issued but did not reach us, send a copy with its number and issue date']),
    ],
    request: { to: 'physician', question: 'Did you issue a Copperline referral for physical therapy for the left hip on or before September 8, 2026? If so, please send a copy showing its number and issue date.', why: 'The payer will only process the visits with a referral that was issued before them. One may not be backdated.' },
  },
  h6: {
    path: 'appeal', confidence: 'high',
    whyDenied: 'The reviewer counted cancelled appointments as visits and called the progress report late.',
    reasoning: [s('Absences do not count as treatment days.', ['rules', 'Holidays, sick days and other\n  absences are not treatment days and do not count.'])],
    letter: {
      subject: 'Request for redetermination, SB-40613', attachments: ['attendance', 'report'],
      paragraphs: [
        s('The patient was not seen on May 21, 2026 or June 4, 2026.', ['attendance', '05/21/2026,Thu,CANCELLED,Dale,patient ill - not seen'], ['attendance', '06/04/2026,Thu,CANCELLED,Dale,ride did not come - not seen']),
        s('The reporting period closed on June 22, 2026 and the therapist wrote the report on June 25, 2026.', ['report', 'Written 06/25/2026'], ['report', 'Covers 05/11/2026 to 06/22/2026']),
        s('Medicare allows 7 calendar days after the period ends.', ['rules', 'must be written within 7 calendar days after the period ends']),
        ask,
      ],
    },
  },
};
