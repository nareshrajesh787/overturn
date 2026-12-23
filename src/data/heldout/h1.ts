import type { CaseFile } from '../../core/types.ts';
import { CLINIC_B, line } from './clinic.ts';

export const h1: CaseFile = {
  id: 'h1',
  title: 'August evaluation denied as previously paid',
  claim: {
    id: 'SB-41207',
    patient: { name: 'Delphine Okonjo', dob: '1996-01-19', memberId: 'APH 660 41 2298' },
    payer: 'Arbor Point Health',
    provider: CLINIC_B,
    submittedOn: '2026-08-25',
    lines: [
      line(1, '2026-08-20', '97162', 1, 'CO-B13'),
      line(2, '2026-08-20', '97110', 1, 'CO-45', [], 2890),
      line(3, '2026-08-20', '97116', 1, 'CO-45', [], 2710),
    ],
  },
  deniedOn: '2026-09-16',
  disputeBy: '2027-03-15',
  today: '2026-10-01',
  docs: [
    {
      id: 'eop', kind: 'denial_letter', title: 'Arbor Point explanation of payment', date: '2026-09-16',
      text: `Arbor Point Health | Explanation of Payment | 09/16/2026
Saltmarsh Bay Rehabilitation | Claim SB-41207
Member: Delphine Okonjo | APH 660 41 2298

DOS        | Code     | Units | Billed | Paid  | Adj
08/20/2026 | 97162 GP | 1     | 158.00 |  0.00 | CO-B13
08/20/2026 | 97110 GP | 1     |  55.00 | 28.90 | CO-45
08/20/2026 | 97116 GP | 1     |  54.00 | 27.10 | CO-45

CO-B13: Previously paid. Payment for this claim/service may have been provided in a previous payment.

Message: An initial physical therapy evaluation for this member was paid to your office for 01/13/2026. We
allow one initial evaluation per condition in 12 months. If this visit was a reassessment, you may send a
corrected claim with code 97164. See Reimbursement Guideline RG-22 for other options.
Contracted rate for 97162: $94.75.`,
    },
    {
      id: 'eval-jan', kind: 'evaluation', title: 'Evaluation, January', date: '2026-01-13',
      text: `Saltmarsh Bay Rehabilitation. Initial evaluation, 01/13/2026.
Delphine Okonjo, date of birth 01/19/1996, chart 7731.

Ms. Okonjo is a 29-year-old pastry cook with four months of left shoulder pain that began when the bakery
changed mixers. She has pain lifting sheet pans above chest height and sleeping on the left. No numbness.
Diagnosis on the referral is M75.102, left rotator cuff tear or rupture, unspecified, not traumatic.

Left shoulder flexion is 141 degrees and abduction 128 degrees, both painful at the end. External rotation
strength is 4-/5. Empty can is positive. Neck screen is clear. QuickDASH is 45.

Plan is two visits a week for eight weeks.                              Rowan Achebe, PT, DPT`,
    },
    {
      id: 'summary-mar', kind: 'progress_report', title: 'Therapy summary, March', date: '2026-03-26',
      text: `Saltmarsh Bay Rehabilitation. Discharge summary, 03/26/2026.
Delphine Okonjo, chart 7731. Seen 14 times, 01/13/2026 to 03/26/2026, for left shoulder pain.

She met all goals. Flexion is 172 degrees, external rotation strength 5/5, and QuickDASH fell from 45 to 7.
She is back to full bakery shifts and has a band program to keep up twice a week.

Discharged from physical therapy today. No follow-up is planned. She was told to call if the shoulder flares.
She asked whether we sell the grippy socks from the waiting room. We do not.
                                                                        Rowan Achebe, PT, DPT`,
    },
    {
      id: 'order-aug', kind: 'referral', title: 'Referral, August', date: '2026-08-18',
      text: `BAYSIDE ORTHOPEDIC GROUP                                      Order date 08/18/2026
Patient: OKONJO, DELPHINE     DOB 01/19/1996
Dx: S82.851D displaced trimalleolar fracture of right lower leg, subsequent, routine healing
ORIF 07/06/2026. Out of boot as of today. Weight bearing as tolerated.
Rx: Physical therapy, evaluate and treat, 2-3x/week x 8 weeks. ROM, strength, gait.
Signed electronically, Wendell Moss, MD   08/18/2026 11:03`,
    },
    {
      id: 'eval-aug', kind: 'evaluation', title: 'Evaluation, August', date: '2026-08-20',
      text: `Saltmarsh Bay Rehabilitation. Initial evaluation, 08/20/2026.
Delphine Okonjo, date of birth 01/19/1996, chart 7731.

Ms. Okonjo is a 30-year-old pastry cook who fell from her bicycle on 07/03/2026 and broke her right ankle in
three places. Dr. Moss fixed it with plates and screws on 07/06/2026 and cleared her to walk without the boot
two days ago. She is known to us from the winter, when we treated her shoulder. The shoulder is fine and was
not examined today. She lives up two flights and is off work until October.

She walks with one crutch, short steps on the left, no push-off on the right. Right ankle dorsiflexion is
minus 4 degrees and plantarflexion 26 degrees. Swelling by figure-of-eight is 55.5 cm against 51.0 cm. The
incisions are closed. Calf raise is not possible on the right. LEFS is 21/80.

Moderate complexity evaluation, 97162, 35 minutes, untimed. Then 97110 for 14 min (ankle pumps, towel stretch,
home program) and 97116 for 10 min (crutch gait, heel strike). Total timed 24 min. Total treatment time 59 min.

Goals are to walk without a device, climb two flights step over step, and stand an eight-hour shift.
Plan is two or three visits a week for eight weeks.                     Rowan Achebe, PT, DPT`,
    },
    {
      id: 'desk', kind: 'billing_note', title: 'Office log', date: '2026-09-24',
      text: `Office log, chart 7731
08/19  Booked 08/20 as "RE-EVAL returning pt" because she is already in the system. LT
08/20  New referral scanned. Copay $30.
09/24  EOP came. Payer says we already got paid for the eval. LT thinks we should just rebill it as 97164 since
       that is how it was booked, 97164 pays about $66. Rowan out until Monday.
09/24  She still owes $30 from 02/05, sent text.`,
    },
    {
      id: 'guideline', kind: 'payer_policy', title: 'Arbor Point guideline RG-22', date: '2026-01-01',
      text: `Arbor Point Health. Reimbursement Guideline RG-22, Therapy Evaluations. Effective 01/01/2026.

a. One initial evaluation (97161, 97162, 97163) is paid per condition in any 12 months.
b. A second initial evaluation within 12 months is paid when the patient presents with a new injury or a
   different condition. It does not matter that the patient has been treated by the same office before.
c. Code 97164 is for reassessing a condition already under an active plan of care. It may not be used for a new
   condition, and it may not be used as a substitute to obtain payment.
d. The claims system cannot tell conditions apart. If (b) applies, appeal within 180 days with the evaluation or
   order for the new condition, and a record from the earlier episode showing what was treated then.`,
    },
  ],
};
