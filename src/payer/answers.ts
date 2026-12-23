import type { ClaimChange, Path } from '../core/types.ts';

/** Something a reviewer has to see before paying. Any one of the sources is enough. */
export interface Proof {
  /** Finishes the sentence "We did not find ..." */
  missing: string;
  any: {
    doc: string;
    /** The cited quote must contain at least one. Left out: any quote from the document will do. */
    phrases?: string[];
  }[];
  /** Claim lines this proof decides. Left out: the whole appeal. */
  lines?: number[];
  /** The payer already holds its own rules, so these need not be enclosed. */
  enclosed?: false;
}

export interface Answer {
  path: Path;
  lesson: string;
  /** Cents the payer will newly pay per claim line when everything is right. */
  pays: Record<number, number>;
  proofs?: Proof[];
  /** For a corrected claim: what each line may be changed to. */
  corrections?: { line: number; field: ClaimChange['field']; to: string[] }[];
  /** True when fixing only some lines still leaves the claim wrong. */
  allCorrections?: boolean;
  /** For need_info. */
  ask?: 'therapist' | 'physician' | 'front_desk';
  /** The payer's answer to an appeal that should not have been sent. */
  toAppeal?: string;
  /** The payer's answer to a corrected claim that should not have been sent. */
  toCorrection: string;
}

const FALSE_CLAIM = 'Reporting it would be a false claim.';

export const ANSWERS: Record<string, Answer> = {
  'skilled-need': {
    path: 'appeal',
    lesson: 'A visit count is not a reason to deny: measured progress plus hands-on skilled care meets this policy.',
    pays: { 1: 6300, 2: 2925, 3: 3150, 4: 2925, 5: 3640 },
    proofs: [
      {
        missing: 'an objective measure showing progress since the start of care, from the progress report',
        any: [{ doc: 'progress', phrases: ['112 deg', '11.2 sec', '11 reps', '47/80', 'lacks 3 deg', '3+/5 4/5', '10 deg 2 deg', 'reciprocal up', 'gains in every measure'] }],
      },
      {
        missing: 'evidence that the treatment needed the skills of a therapist',
        any: [
          { doc: 'progress', phrases: ['skilled care', 'end-range joint mobilization', 'cannot do himself', 'progress loading', 'effusion response', 'program was changed'] },
          { doc: 'note-0804', phrases: ['gr IV', 'tibiofemoral', 'tactile cues', 'end-range mobilization', 'PT monitoring', 'girth check'] },
          { doc: 'note-0806', phrases: ['gr IV', 'tibiofemoral', 'corrected knee valgus', 'correction by PT', 'unsafe on a ladder', 'effusion check'] },
        ],
      },
      { missing: 'the treatment note for 08/04/2026', any: [{ doc: 'note-0804' }], lines: [1, 2] },
      { missing: 'the treatment note for 08/06/2026', any: [{ doc: 'note-0806' }], lines: [3, 4, 5] },
    ],
    toCorrection: 'The claim was denied for medical necessity, not for how it was coded. The changes submitted are not supported by the record.',
  },

  'over-threshold': {
    path: 'corrected_claim',
    lesson: 'The Medicare therapy threshold is not a cap: when the chart supports the care, the missing KX modifier is the fix.',
    pays: { 1: 2203, 2: 4806, 3: 1952 },
    corrections: [1, 2, 3].map((line) => ({ line, field: 'modifiers' as const, to: ['GP,KX'] })),
    toAppeal: 'The claim still carries no KX modifier, so the threshold denial stands. An omitted modifier is corrected through a clerical error reopening, not a redetermination.',
    toCorrection: 'The changes submitted do not address the threshold denial or are not supported by the record.',
  },

  'two-regions': {
    path: 'corrected_claim',
    lesson: 'Manual therapy to the neck and activities for the knee, in separate timed blocks, is what the 59 or XS modifier is for.',
    pays: { 2: 3380, 5: 3380 },
    corrections: [2, 5].map((line) => ({ line, field: 'modifiers' as const, to: ['GP,59', 'GP,XS'] })),
    toAppeal: 'Returned without review. Under PP-114 section 4 a bundled line is fixed with a corrected claim, not a letter.',
    toCorrection: 'The changes submitted are not supported by the record.',
  },

  'same-region': {
    path: 'write_off',
    lesson: 'Same shoulder, same fifteen minutes: the payer is right, and adding 59 would be a false statement.',
    pays: {},
    toAppeal: 'The treatment note shows 97140 and 97530 delivered to the right shoulder in the same time block. PP-114 bundles them and the denial is correct.',
    toCorrection: `Records requested on audit show both services to the right shoulder from 10:27 to 10:42. The record does not support a separate service. ${FALSE_CLAIM}`,
  },

  'auth-on-file': {
    path: 'appeal',
    lesson: 'The authorization was valid and simply left off the claim, so the approval letter and visit count settle it.',
    pays: { 1: 4150, 2: 3340, 3: 3590 },
    proofs: [
      {
        missing: 'the approval letter that covers 09/15/2026',
        any: [{ doc: 'auth-july', phrases: ['CV-7740318-PT', '08/03/2026 through 10/30/2026', 'Visits approved: 12'] }],
      },
      { missing: 'the treatment note showing the date of service and the visit count', any: [{ doc: 'note-0915' }] },
    ],
    toCorrection: 'Denied as a duplicate. When an authorization number was left off, manual section 9.3 requires an administrative appeal with the approval letter.',
  },

  'auth-expired': {
    path: 'write_off',
    lesson: 'Unused visits do not stretch an end date, and none of the plan\'s three retroactive exceptions happened here.',
    pays: {},
    toAppeal: 'Authorization CV-7698255-PT ended 07/31/2026 and CV-7761904-PT began 08/17/2026. Neither covers 08/11/2026, and no exception in manual section 9.4 applies.',
    toCorrection: `No authorization covers 08/11/2026, and the record does not support the changes submitted. ${FALSE_CLAIM}`,
  },

  'filed-on-time': {
    path: 'appeal',
    lesson: 'The payer\'s own acknowledgment beats its received date; a clearinghouse rejection or a sent date proves nothing.',
    pays: { 1: 8860, 2: 3150, 3: 2925 },
    proofs: [
      {
        missing: 'a payer-level acknowledgment (277CA) showing we accepted this claim within 90 days of service',
        any: [{ doc: 'report-0715', phrases: ['A2:20', 'Accepted for processing', 'NM261960040877'] }],
      },
    ],
    toCorrection: 'A corrected claim does not change the date the original was filed. The time limit denial stands. Send proof of timely filing with an appeal.',
  },

  'unsigned-plan': {
    path: 'appeal',
    lesson: 'Since 2025 a referral on file plus proof the plan reached the physician within 30 days replaces the missing signature.',
    pays: { 1: 4390, 2: 1952, 3: 2203, 4: 2403, 5: 1952 },
    proofs: [
      {
        missing: 'a signed and dated order or referral from the treating practitioner',
        any: [{ doc: 'referral', phrases: ['Electronically signed', 'Imogen Sayre', 'evaluate and treat', '03/04/2026'] }],
      },
      {
        missing: 'evidence that the plan of care was delivered to that practitioner within 30 days of the evaluation',
        any: [{ doc: 'fax-log', phrases: ['03/12/2026', 'OK - received, 3 of 3'] }],
      },
    ],
    toCorrection: 'The denial concerns certification of the plan of care, which a change to the claim lines cannot supply. The changes are not supported by the record.',
  },

  'too-many-units': {
    path: 'corrected_claim',
    lesson: 'Fifty-two timed minutes is three units, not five; unattended stimulation never adds to the timed total.',
    pays: { 1: 3020, 2: 3510 },
    corrections: [{ line: 1, field: 'units', to: ['1'] }, { line: 2, field: 'units', to: ['1'] }],
    allCorrections: true,
    toAppeal: 'The note records 52 timed minutes, which supports 3 timed units. 5 were billed. Send a corrected claim.',
    toCorrection: `The note records 52 timed minutes: one unit each of 97110, 97140 and 97530. The corrected claim does not match. ${FALSE_CLAIM}`,
  },

  'true-duplicate': {
    path: 'write_off',
    lesson: 'The visit was already paid under another account number; the open balance is a posting error, not money owed.',
    pays: {},
    toAppeal: 'This visit was paid on 07/13/2026 under account TH-26-0641. The record shows one treatment session on 06/24/2026. Nothing further is owed.',
    toCorrection: `The record shows one treatment session on 06/24/2026, already paid. It does not support a second billing. ${FALSE_CLAIM}`,
  },

  maintenance: {
    path: 'appeal',
    lesson: 'Medicare covers skilled maintenance: the test is whether a therapist is needed, not whether the patient will improve.',
    pays: { 1: 4806, 2: 1952, 3: 2403, 4: 1952, 5: 2650 },
    proofs: [
      {
        missing: 'the coverage rule for maintenance therapy, which is the basis on which these visits could be paid',
        any: [{ doc: 'policy', phrases: ['does not depend on whether', 'maintain function', 'prevent or slow decline', 'carry out a maintenance program', 'Jimmo'] }],
        enclosed: false,
      },
      {
        missing: 'evidence that this patient needed a therapist, rather than a home program, to hold function safely',
        any: [
          { doc: 'plan', phrases: ['blood pressure drops', 'decided in the moment', 'trial without therapist visits', 'response changes with medication'] },
          { doc: 'progress', phrases: ['home program only', 'declined on every measure', '36/56', '19.6', '0.61', '5-6', 'run this program safely', 'therapist visits stopped'] },
          { doc: 'note-0818', phrases: ['104/62', 'Needed PT judgment', 'not safe for husband', 'Swapped floor transitions', 'Therapist stopped'] },
          { doc: 'note-0827', phrases: ['Program revised', 'therapist perturbations', 'recovered with assist', 'hand placement changed'] },
        ],
      },
      { missing: 'the treatment note for 08/18/2026', any: [{ doc: 'note-0818' }], lines: [1, 2] },
      { missing: 'the treatment note for 08/27/2026', any: [{ doc: 'note-0827' }], lines: [3, 4, 5] },
    ],
    toCorrection: 'The visits were denied for medical necessity, not for how they were coded. The changes submitted are not supported by the record.',
  },

  'missing-minutes': {
    path: 'need_info',
    lesson: 'Only the treating therapist can supply treatment minutes, in a signed late entry; nobody else may guess them.',
    pays: {},
    ask: 'therapist',
    toAppeal: 'The treatment note for 09/02/2026 still shows no total timed minutes and no total treatment time. The units cannot be verified.',
    toCorrection: `The note for 09/02/2026 records no treatment minutes, so it does not support any number of timed units. ${FALSE_CLAIM}`,
  },
};
