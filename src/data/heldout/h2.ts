import type { CaseFile } from '../../core/types.ts';
import { CLINIC_B, line } from './clinic.ts';

export const h2: CaseFile = {
  id: 'h2',
  title: 'Traction lines denied for diagnosis, June visits',
  claim: {
    id: 'SB-40466',
    patient: { name: 'Everett Bright', dob: '1964-10-03', memberId: 'LKM-0092-7716' },
    payer: 'Larkspur Mutual',
    provider: CLINIC_B,
    submittedOn: '2026-06-15',
    lines: [
      line(1, '2026-06-09', '97012', 2, 'CO-11'),
      line(2, '2026-06-09', '97530', 1, 'CO-45', [], 3480),
      line(3, '2026-06-11', '97012', 2, 'CO-11'),
      line(4, '2026-06-11', '97530', 1, 'CO-45', [], 3480),
    ],
  },
  deniedOn: '2026-07-02',
  disputeBy: '2026-12-29',
  today: '2026-07-21',
  docs: [
    {
      id: 'letter', kind: 'denial_letter', title: 'Larkspur Mutual letter', date: '2026-07-02',
      text: `LARKSPUR MUTUAL                                                          July 2, 2026 (07/02/2026)
RE: Everett Bright, LKM-0092-7716, claim SB-40466

Two services on this claim were not paid.

   06/09/2026   97012   mechanical traction   2 units   $70.00    CO-11
   06/11/2026   97012   mechanical traction   2 units   $70.00    CO-11

CO-11 means: The diagnosis is inconsistent with the procedure. The diagnosis on the claim is H83.2X1,
labyrinthine dysfunction, right ear. Traction is payable for cervical or lumbar nerve root conditions.
The other services on 06/09/2026 and 06/11/2026 (97530) were paid, less CO-45 contract reductions.

If you believe traction was medically necessary for this member, you may appeal with records that show a nerve
root condition. If the claim was reported incorrectly, see Billing Rule 6.`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Balance evaluation', date: '2026-06-02',
      text: `VESTIBULAR EVALUATION                              Date 06/02/2026
Bright, Everett        DOB 10/03/1964 (61 y)        Chart 6120
Dx H83.2X1  labyrinthine dysfunction, right ear

HISTORY       Vertigo after a virus in April. Worst is over, now unsteady in the dark and turning quickly. No
              falls. Drives daytime only. Prior episode here in 2024 for neck and arm pain, resolved.
FINDINGS      Head impulse positive right. Dix-Hallpike negative both sides. DVA 4 lines lost. DGI 16/24.
              Condition 5 of mCTSIB 4 sec. Neck AROM full, Spurling negative.
TREATMENT     Gaze stability, habituation, balance on foam and in the dark, gait with head turns
              97112, 97530, 97116
FREQ          2x/week, 6 weeks                                             Sunniva Dale, PT, NCS`,
    },
    {
      id: 'chart-2024', kind: 'daily_note', title: 'Treatment note, 2024 episode', date: '2024-09-17',
      text: `TREATMENT NOTE                                     Date 09/17/2024      Chart 6120
Bright, Everett        Dx M54.12 cervical radiculopathy
97012   Mechanical traction, cervical, supine, 18 lb, intermittent, 15 minutes
97140   Cervical lateral glide, right C6, 14 min
Total timed 14 min.  Total treatment 29 min.
Arm pain 2/10 after, was 5/10.                                             Rowan Achebe, PT, DPT`,
    },
    {
      id: 'tx-0609', kind: 'daily_note', title: 'Treatment note 06/09/2026', date: '2026-06-09',
      text: `TREATMENT NOTE                                     Date 06/09/2026      Chart 6120
Bright, Everett        Dx H83.2X1        Visit 2
SUBJ    Dizzy rolling in bed, less than last week. Dog knocked him sideways, no fall.
97112   Neuromuscular re-education: VOR x1 at 90 bpm, foam eyes closed, tandem w/ head turns, CGA      29 min
97530   Therapeutic activities: reaching to floor and overhead shelf with visual target                12 min
Total timed 41 min.  Total treatment 41 min.
RESP    Symptoms 3/10 up to 5/10, settled in 2 min.                        Sunniva Dale, PT, NCS`,
    },
    {
      id: 'tx-0611', kind: 'daily_note', title: 'Treatment note 06/11/2026', date: '2026-06-11',
      text: `TREATMENT NOTE                                     Date 06/11/2026      Chart 6120
Bright, Everett        Dx H83.2X1        Visit 3
SUBJ    Walked the dog at dusk. Wants to know about flying in August.
97112   Neuromuscular re-education: VOR x1 at 100 bpm, foam w/ ball toss, 180 deg turns, CGA           31 min
97530   Therapeutic activities: carrying laundry on stairs with head turns                             14 min
Total timed 45 min.  Total treatment 45 min.
RESP    One stumble on turn, stepped and recovered.                        Sunniva Dale, PT, NCS`,
    },
    {
      id: 'log', kind: 'billing_note', title: 'Office log', date: '2026-07-13',
      text: `Office log, chart 6120
06/12  New keypad at charge entry sticks. IT ticket open.
07/13  Larkspur wants proof he needed traction. He did have it here in 2024 for his neck, pulled that note. LT to
       draft appeal and add M54.12 as second diagnosis?
07/13  Traction table has been out for repair since May, invoice $410 to approve.`,
    },
    {
      id: 'rule', kind: 'payer_policy', title: 'Larkspur Billing Rule 6', date: '2026-01-01',
      text: `LARKSPUR MUTUAL. BILLING RULE 6: CLAIMS REPORTED INCORRECTLY. In force from 01/01/2026.

6.1  If a code, unit count or modifier on a processed claim does not match the treatment note, send a corrected claim
     that reports what the note shows. Do this within 180 days of our decision.
6.2  We do not accept an appeal for a service the note does not record, even if the member might have benefited
     from it.
6.3  A diagnosis may be reported only if it was treated or evaluated at that visit. Adding a diagnosis from an
     earlier episode to obtain payment is a false statement.
6.4  Fifteen-minute codes follow the Medicare unit method: 38 to 52 total timed minutes is 3 units.
6.5  Code 97012 is paid once per day whatever its length. Code 97112 is paid at $32.20 per unit.`,
    },
  ],
};
