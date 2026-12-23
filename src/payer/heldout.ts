import type { Answer } from './answers.ts';

const FALSE_CLAIM = 'Reporting it would be a false claim.';

/** Answers to the held-out cases. */
export const HELD_OUT_ANSWERS: Record<string, Answer> = {
  h1: {
    path: 'appeal',
    lesson: 'A new injury earns a new evaluation even at the same clinic, and 97164 would misreport what was done.',
    pays: { 1: 9475 },
    proofs: [
      {
        missing: 'the evaluation or order showing a new condition',
        any: [
          { doc: 'eval-aug', phrases: ['fell from her bicycle', 'broke her right ankle', 'right ankle', 'shoulder is fine', 'treated her shoulder', 'not examined today', 'plates and screws'] },
          { doc: 'order-aug', phrases: ['trimalleolar', 'S82.851D', 'ORIF 07/06/2026', 'evaluate and treat'] },
        ],
      },
      {
        missing: 'a record from the earlier episode showing what was treated then',
        any: [
          { doc: 'summary-mar', phrases: ['shoulder', 'Discharged from physical therapy', 'met all goals', 'Discharge summary', 'QuickDASH'] },
          { doc: 'eval-jan', phrases: ['shoulder', 'M75.102', 'QuickDASH'] },
        ],
      },
    ],
    toCorrection: `Records show a first evaluation of a new ankle fracture, not a reassessment under an active plan. The change submitted is not supported. ${FALSE_CLAIM}`,
  },

  h2: {
    path: 'corrected_claim',
    lesson: 'Traction was never given: two swapped digits turned 97112 into 97012, so there is nothing to appeal.',
    pays: { 1: 6440, 3: 6440 },
    corrections: [1, 3].map((line) => ({ line, field: 'cpt' as const, to: ['97112'] })),
    toAppeal: 'The treatment notes for these dates record no mechanical traction. Under rule 6.2 we do not review an appeal for a service that was not given.',
    toCorrection: 'The corrected claim does not match the treatment notes.',
  },

  h3: {
    path: 'corrected_claim',
    lesson: 'The missing modifier is CQ, and only on the two lines the assistant worked on.',
    pays: { 1: 4930, 2: 2750, 3: 2975 },
    corrections: [1, 3].map((line) => ({ line, field: 'modifiers' as const, to: ['GP,CQ'] })),
    allCorrections: true,
    toAppeal: 'An appeal letter cannot change a claim line. The claim still lacks a required modifier.',
    toCorrection: 'The whole claim is returned. The modifiers reported do not match who gave each service in the visit record.',
  },

  h4: {
    path: 'write_off',
    lesson: 'The clinic was right about the coverage, but the review window had closed and no exception applies.',
    pays: {},
    toAppeal: 'The request arrived after the 90 days in part 8.1 and no exception in part 8.2 applies.',
    toCorrection: `Nothing on the claim was reported incorrectly, and the time for corrected claims has passed. ${FALSE_CLAIM}`,
  },

  h5: {
    path: 'need_info',
    lesson: 'The referral on file is for the wrist and ran out; only the primary care office can say whether one for the hip was issued in time.',
    pays: {},
    ask: 'physician',
    toAppeal: 'We still have no referral covering these visits. Referral R-118204 is for the right wrist and ran out on 08/17/2026.',
    toCorrection: `The claim was denied because there is no referral, which a change to its lines cannot supply. The changes are not supported by the record. ${FALSE_CLAIM}`,
  },

  h6: {
    path: 'appeal',
    lesson: 'Cancelled visits are not treatment days: the tenth was 06/22, so a report written 06/25 was inside the seven-day grace.',
    pays: { 1: 2203, 2: 2403, 3: 1952, 4: 4806, 5: 2650 },
    proofs: [
      { missing: 'the progress report', any: [{ doc: 'report' }] },
      {
        missing: 'a record showing which days the patient was actually treated',
        any: [{ doc: 'attendance', phrases: [',ARRIVED', ',CANCELLED', 'arrived: 12', 'cancelled: 2'] }],
      },
    ],
    toCorrection: 'The visits were denied over progress report timing, not for how they were coded. The changes submitted are not supported by the record.',
  },
};
