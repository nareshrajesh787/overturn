import type { CaseFile } from '../../core/types.ts';
import { CLINIC, MEDICARE, deniedLine } from '../clinic.ts';

export const overThreshold: CaseFile = {
  id: 'over-threshold',
  title: 'October Medicare visit denied as benefit maximum reached',
  claim: {
    id: 'TH-26-1016',
    // Medicare numbers never use S, L, O, I, B or Z, so this cannot be anyone's.
    patient: { name: 'Lorraine Pikett', dob: '1949-11-02', memberId: '1SL0-OB2-IZ31' },
    payer: MEDICARE,
    provider: CLINIC.name,
    submittedOn: '2026-10-09',
    lines: [
      deniedLine(1, '2026-10-06', '97110', 1, 'CO-119'),
      deniedLine(2, '2026-10-06', '97112', 2, 'CO-119'),
      deniedLine(3, '2026-10-06', '97116', 1, 'CO-119'),
    ],
  },
  deniedOn: '2026-10-27',
  disputeBy: '2027-03-01',
  today: '2026-11-09',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Medicare remittance notice', date: '2026-10-27',
      text: `MEDICARE PART B - REMITTANCE NOTICE (provider copy)
Notice date 10/27/2026
Provider: TERN HOLLOW PHYSICAL THERAPY
Beneficiary: LORRAINE PIKETT     Medicare no. 1SL0-OB2-IZ31     Acct TH-26-1016

SERV DATE   PROC    MODS  UNITS   BILLED    ALLOWED   PAID    ADJ
10/06/2026  97110   GP    1        62.00      0.00    0.00    CO-119
10/06/2026  97112   GP    2       128.00      0.00    0.00    CO-119
10/06/2026  97116   GP    1        60.00      0.00    0.00    CO-119
                          TOTAL   250.00               0.00

CO-119: Benefit maximum for this time period or occurrence has been reached.

If you do not agree with this decision you may request a redetermination within 120 days of receiving this
notice. Notices are presumed received 5 days after the notice date. Minor errors or omissions on the claim
can be corrected through a reopening without an appeal.`,
    },
    {
      id: 'ledger', kind: 'billing_note', title: 'Billing worksheet: Medicare therapy accumulator', date: '2026-10-28',
      text: `ACCUMULATOR WORKSHEET - Pikett, Lorraine - calendar year 2026 (allowed amounts)
Pulled from eligibility portal 10/28/2026 by M. Quint

PT, this clinic, 06/15/2026 through 10/01/2026     26 visits      $2,283.78
SLP, Millhaven Voice & Swallow, Feb 2026            2 visits        $212.40
                                                                 ---------
PT + SLP used before 10/06/2026                                  $2,496.18
OT used                                                               0.00
Part B deductible: met 02/2026

10/06 claim as sent: 97110 GP, 97112 GP x2, 97116 GP. No other modifiers on the claim.
Estimated allowed for 10/06 after multiple-procedure reduction: $114.30
Estimated Medicare payment (80 percent, less sequestration):     $89.61

Also open on this account: secondary plan needs new coordination-of-benefits form. Called 10/22, left msg.`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Initial evaluation, right hip', date: '2026-06-15',
      text: `INITIAL EVALUATION   Lorraine Pikett   DOB 11/02/1949 (76 y)   MRN 20377
Date 06/15/2026   Referring: Tobias Renwick, MD
Dx: S72.141D R intertrochanteric fx, subsequent encounter, routine healing; R26.89 gait abnormality
Hx: Fall on wet kitchen floor 05/16/2026, ORIF 05/18/2026, inpatient rehab to 06/11/2026. WBAT.
    Lives alone, apartment, elevator. Osteoporosis, hypothyroid, cataract surgery 2019. Retired librarian.
    Seen by SLP in February for voice strain, resolved.
Berg 34/56. Gait speed 0.48 m/s with RW. TUG 28.0 sec. R hip abd 2+/5, ext 3-/5.
5x sit-to-stand: unable without arms.
Goals: community ambulation at 1.0 m/s with cane or less, Berg 50/56, independent with bus and shopping.
Plan 2x/wk. Luis Arrieta, PT, OCS`,
    },
    {
      id: 'recert', kind: 'plan_of_care', title: 'Updated plan of care', date: '2026-09-10',
      text: `UPDATED PLAN OF CARE / RECERTIFICATION   Lorraine Pikett   MRN 20377
Certification period 09/10/2026 - 12/08/2026
Dx: S72.141D, R26.89
Freq/duration: 2x/week x 8 weeks, then 1x/week x 4 weeks
Interventions: 97110, 97112, 97116, 97530
Goals: Berg 50/56; gait speed 1.0 m/s; curb and bus step without assist; no falls x 60 days

Reason for continued care: still walking below community speed, cane use only started 09/01.
Luis Arrieta, PT, OCS   09/10/2026

I certify the need for these services furnished under this plan while under my care.
Signed: Tobias Renwick, MD     Date: 09/14/2026`,
    },
    {
      id: 'progress', kind: 'progress_report', title: 'Progress report 10/01/2026', date: '2026-10-01',
      text: `PROGRESS REPORT   Lorraine Pikett   MRN 20377   10/01/2026   Visit 26
                       06/15       09/10       10/01       Goal
Berg                   34/56       42/56       46/56       50/56
Gait speed (m/s)       0.48        0.70        0.79        1.0
TUG (sec)              28.0        18.8        16.9        12
R hip abduction        2+/5        3+/5        4-/5        4+/5
Device                 RW          SPC         SPC         none/SPC

Fall 09/21/2026 stepping off a curb, no injury, seen by PCP next day. Reactive stepping to the right is
delayed and she needs hands-on guarding for perturbation training.

Continued skilled therapy is medically necessary: she is improving on every measure, remains below the
Berg and gait speed goals, and fell in the last two weeks. Balance challenge must be graded by a therapist
to be safe with osteoporosis and a healing hip.
Continue per certified plan.
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'note-1006', kind: 'daily_note', title: 'Daily note 10/06/2026', date: '2026-10-06',
      text: `DAILY NOTE   Lorraine Pikett   MRN 20377   10/06/2026   Visit 27
S: No falls since 09/21. Took the bus Saturday with a neighbor. New glasses.
O: 97110 14 min: hip abd/ext machine 25 lb, heel raises
   97112 26 min: reactive stepping R with gait belt, CGA x 3 losses of balance; foam EC; lateral perturbations
   97116 15 min: curb training 6 in with SPC, cues for lead limb, no LOB last 4 of 6
   Total timed 55 min    Total treatment time 55 min
   BP before and after 128/74, 132/76; SpO2 97%
A: Recovers with step in 7 of 10 trials, 4 of 10 on 09/24. Curb still needs CGA.
P: Bus step next.
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'policy', kind: 'payer_policy', title: 'Medicare rules: therapy threshold', date: '2026-01-01',
      text: `MEDICARE REFERENCE SHEET - THERAPY THRESHOLD AND KX MODIFIER (paraphrased; source after each item)

1. For calendar year 2026 the KX modifier threshold is $2,480 for physical therapy and speech-language
   pathology combined, and a separate $2,480 for occupational therapy. It is counted on allowed charges
   for the year. [CMS, Therapy Services, CY 2026 updates]

2. Claims above the threshold without the KX modifier are denied. The threshold is not a hard limit.
   [CMS, Therapy Services; Social Security Act 1833(g)]

3. KX goes on each therapy line that is over the threshold, in addition to GP. By adding it the provider
   attests that the service is reasonable and necessary, needs the skills of a therapist, and is justified
   by documentation in the medical record. It must not be added to a line that is not medically necessary,
   and it must not be added routinely. [Medicare Claims Processing Manual, Pub. 100-04, ch. 5, sec. 10.3.3]

4. When KX was left off and would have been appropriate, the contractor may reopen and adjust the claim
   once told. [Pub. 100-04, ch. 5, sec. 10.3.3] Minor errors and omissions are handled as clerical error
   reopenings, not as redeterminations. [42 CFR 405.980(a)(3)] In practice the clinic sends the corrected
   line modifiers; it does not write an appeal letter.

5. Targeted medical review may apply above $3,000 for PT and SLP combined. [Pub. 100-04, ch. 5, sec. 10.3.4]`,
    },
  ],
};
