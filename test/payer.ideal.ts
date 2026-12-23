import type { ClaimChange, Decision, Statement } from '../src/core/types.ts';

/** Model answers, for tests only. Nothing in src may import this. */
const s = (text: string, ...cites: [string, string][]): Statement => ({ text, citations: cites.map(([docId, quote]) => ({ docId, quote })) });

const ask = s('We request that you review the enclosed records and pay this claim.');

function appeal(whyDenied: string, reasoning: Statement[], subject: string, paragraphs: Statement[], attachments: string[]): Decision {
  return { path: 'appeal', whyDenied, reasoning, confidence: 'high', letter: { subject, paragraphs: [...paragraphs, ask], attachments } };
}
const change = (line: number, field: ClaimChange['field'], from: string, to: string, reason: Statement): ClaimChange => ({ line, field, from, to, reason });

export const IDEAL: Record<string, Decision> = {
  'skilled-need': appeal(
    'The payer said the visits were general conditioning without measurable progress.',
    [s('The progress report shows measured gains.', ['progress', 'Gains in every measure since the start of care.'])],
    'Appeal of claim TH-26-0811',
    [
      s('Right knee flexion improved from 78 to 112 degrees and TUG from 19.4 to 11.2 seconds.',
        ['progress', 'R knee flexion AROM           78 deg             112 deg'], ['progress', 'TUG                           19.4 sec (RW)      11.2 sec (no AD)']),
      s('On August 4, 2026 the therapist mobilized the joint at end range and controlled loading.', ['note-0804', 'Responds to end-range mobilization within session. Not ready to load step-downs without PT monitoring.']),
      s('On August 6, 2026 the therapist corrected a movement fault under load.', ['note-0806', 'Valgus under load needs correction by PT; unsafe on a ladder at present.']),
    ],
    ['progress', 'note-0804', 'note-0806'],
  ),
  'over-threshold': {
    path: 'corrected_claim', confidence: 'high',
    whyDenied: 'The patient is over the yearly Medicare therapy threshold and the claim had no KX modifier.',
    reasoning: [
      s('$2,496.18 had been used before this visit, above the $2,480 threshold.', ['ledger', 'PT + SLP used before 10/06/2026                                  $2,496.18'], ['policy', 'the KX modifier threshold is $2,480 for physical therapy and speech-language\n   pathology combined']),
      s('The therapist documented why care is still needed.', ['progress', 'Continued skilled therapy is medically necessary: she is improving on every measure']),
    ],
    changes: [1, 2, 3].map((line) => change(line, 'modifiers', 'GP', 'GP,KX',
      s('The record supports continued skilled care above the threshold.', ['progress', 'Continued skilled therapy is medically necessary'], ['policy', 'KX goes on each therapy line that is over the threshold, in addition to GP.']))),
  },
  'two-regions': {
    path: 'corrected_claim', confidence: 'high',
    whyDenied: 'The payer bundles manual therapy into therapeutic activities unless a modifier shows they were separate.',
    reasoning: [s('The payer allows the modifier for a different region in a separate block of time.', ['policy', 'manual therapy was performed on a different body region from the therapeutic activities'])],
    changes: [
      change(2, 'modifiers', 'GP', 'GP,59', s('Manual therapy was to the neck, and the activities were for the right knee afterwards.', ['note-0714', '9:04-9:18  97140 (14 min)  Cervical spine'], ['note-0714', '9:19-9:34  97530 (15 min)  R knee'])),
      change(5, 'modifiers', 'GP', 'GP,59', s('Manual therapy was to the neck and upper back, and the activities were for the right knee afterwards.', ['note-0716', '4:02-4:17  97140 (15 min)  Cervical/upper thoracic'], ['note-0716', '4:18-4:34  97530 (16 min)  R knee'])),
    ],
  },
  'same-region': {
    path: 'write_off', confidence: 'high',
    whyDenied: 'Manual therapy is bundled into therapeutic activities.',
    reasoning: [s('Both services were given to the right shoulder at the same time.', ['note-0722', '10:27-10:42  97530 (15 min)  R shoulder'], ['note-0722', '10:27-10:42  97140 (15 min)  R shoulder'], ['note-0722', 'given during the overhead reaches above'])],
  },
  'auth-on-file': appeal(
    'The claim went out without the authorization number.',
    [s('The authorization field was blank on the claim.', ['claim-image', '2300 REF*G1 (prior authorization)     [blank]'])],
    'Administrative appeal of claim TH-26-0933',
    [
      s('Authorization CV-7740318-PT approved 12 visits from August 3, 2026 through October 30, 2026.', ['auth-july', 'Authorization no. CV-7740318-PT'], ['auth-july', 'Visits approved: 12     Valid 08/03/2026 through 10/30/2026']),
      s('The September 15, 2026 visit was visit 8 of 12.', ['note-0915', 'Authorization visit 8 of 12']),
    ],
    ['auth-july', 'note-0915'],
  ),
  'auth-expired': {
    path: 'write_off', confidence: 'high',
    whyDenied: 'The visit fell between two authorizations.',
    reasoning: [
      s('The first authorization ended July 31, 2026.', ['auth-june', 'Valid 06/01/2026 through 07/31/2026']),
      s('The next one began August 17, 2026 and the earlier start date was refused.', ['auth-august', 'Valid 08/17/2026 through 10/16/2026'], ['auth-august', 'The start date requested (08/11/2026) was not approved.']),
      s('The plan does not approve authorizations retroactively for provider oversight.', ['policy', 'Provider oversight, staffing changes, and a pending or later authorization are not exceptions.']),
    ],
  },
  'filed-on-time': appeal(
    'The payer counted from a paper copy it received in August.',
    [s('The payer accepts its own claim acknowledgment as proof.', ['policy', 'a payer-level claim acknowledgment (277CA) showing the claim was accepted by Norwick'])],
    'Appeal of timely filing denial, claim TH-26-0427',
    [s('Norwick accepted this claim for processing on July 15, 2026 under control number NM261960040877.',
      ['report-0715', 'Calloway, B.         TH-26-0427    04/21/2026   265.00     A2:20 Accepted for processing 07/15/2026\n                                                           Payer control no. NM261960040877'])],
    ['report-0715'],
  ),
  'unsigned-plan': appeal(
    'The reviewer saw no physician signature on the plan of care.',
    [s('A signature is not needed when a referral is on file and the plan was delivered in time.', ['policy', 'the signature is not needed on the initial certification\n   when BOTH are in the patient\'s record'])],
    'Request for redetermination, TH-26-0319',
    [
      s('Dr. Sayre signed a referral for physical therapy on March 4, 2026.', ['referral', 'Electronically signed: Imogen Sayre, MD   03/04/2026 14:22']),
      s('The plan of March 10, 2026 was delivered to Dr. Sayre on March 12, 2026.', ['plan', 'Evaluation completed 03/10/2026'], ['fax-log', '03/12/2026 10:31   555-0118 Quarry Rd Family Med, Sayre  Plan of care 03/10   3       OK - received, 3 of 3']),
    ],
    ['referral', 'plan', 'fax-log'],
  ),
  'too-many-units': {
    path: 'corrected_claim', confidence: 'high',
    whyDenied: 'More timed units were billed than the minutes support.',
    reasoning: [s('The note records 52 timed minutes, which supports 3 units.', ['note-0819', 'Total timed 52 min'], ['policy', '38 to 52 minutes    3 units'])],
    changes: [
      change(1, 'units', '2', '1', s('Exercise took 24 minutes and the day supports 3 timed units in all.', ['note-0819', '97110  24 min'], ['policy', '38 to 52 minutes    3 units'])),
      change(2, 'units', '2', '1', s('Therapeutic activities took 16 minutes.', ['note-0819', '97530  16 min'])),
    ],
  },
  'true-duplicate': {
    path: 'write_off', confidence: 'high',
    whyDenied: 'The same visit was billed twice.',
    reasoning: [
      s('The visit was paid under account TH-26-0641.', ['remit-0713', 'TH-26-0641   Achterberg, Samuel     06/24/2026   97110    2       124.00     63.00    63.00']),
      s('The morning appointment was moved, so there was one session.', ['schedule', '06/24/2026   9:00 AM   Arrieta    Rescheduled by patient']),
    ],
  },
  maintenance: appeal(
    'The reviewer said therapy must stop because scores are no longer improving.',
    [s('Medicare covers skilled maintenance therapy.', ['policy', 'coverage does not depend on whether the patient can improve'])],
    'Request for redetermination, TH-26-0857',
    [
      s('Maintenance coverage depends on the need for skilled care, not on improvement.', ['policy', 'coverage does not depend on whether the patient can improve. It depends on whether\n   the patient needs skilled care to maintain function or to prevent or slow decline.']),
      s('With a home program only, she declined on every measure and had one fall.', ['progress', 'She\ndeclined on every measure, with one fall in the bathroom 07/22']),
      s('On August 18, 2026 her blood pressure fell to 104/62 on standing and the therapist stopped and changed the session.', ['note-0818', 'standing 1 min 104/62 with lightheadedness. Therapist stopped']),
      s('On August 27, 2026 the therapist revised the program for new medication timing.', ['note-0827', 'Program revised for new medication timing.']),
    ],
    ['progress', 'note-0818', 'note-0827'],
  ),
  'missing-minutes': {
    path: 'need_info', confidence: 'high',
    whyDenied: 'The treatment note has no treatment minutes.',
    reasoning: [
      s('The minutes were left blank.', ['note-0902', 'Total timed ____ min    Total treatment time ____ min']),
      s('Only the treating clinician may add them.', ['policy', 'be signed by the clinician who gave the treatment']),
    ],
    request: { to: 'therapist', question: 'What were the total timed minutes and total treatment time on September 2, 2026? Please add a signed late entry stating what it is based on.', why: 'The payer will not accept a note without them, and nobody else may supply them.' },
  },
};
