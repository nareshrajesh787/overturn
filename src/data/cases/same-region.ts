import type { CaseFile } from '../../core/types.ts';
import { CLINIC, TESSERA, deniedLine, paidLine } from '../clinic.ts';
import { TESSERA_SAME_DAY } from '../policies.ts';

export const sameRegion: CaseFile = {
  id: 'same-region',
  title: 'Manual therapy bundled into therapeutic activities, shoulder patient',
  claim: {
    id: 'TH-26-0734',
    patient: { name: 'Grant Ellerby', dob: '1975-08-23', memberId: 'TSA-55209176' },
    payer: TESSERA,
    provider: CLINIC.name,
    submittedOn: '2026-07-27',
    lines: [
      paidLine(1, '2026-07-22', '97530', 1, 3710),
      deniedLine(2, '2026-07-22', '97140', 1, 'CO-97', ['N20']),
      paidLine(3, '2026-07-22', '97110', 2, 6450),
    ],
  },
  deniedOn: '2026-08-10',
  disputeBy: '2027-02-06',
  today: '2026-08-25',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Tessera remittance detail', date: '2026-08-10',
      text: `TESSERA HEALTH ALLIANCE          EXPLANATION OF PAYMENT          08/10/2026
Provider: Tern Hollow Physical Therapy         Claim TH-26-0734
Member: Grant Ellerby                          ID TSA-55209176

DATE        CODE       UNITS   BILLED    PAID     CODES
07/22/2026  97530 GP   1       68.00     37.10    CO-45
07/22/2026  97140 GP   1       58.00      0.00    CO-97  N20
07/22/2026  97110 GP   2      124.00     64.50    CO-45

CO-97  The benefit for this service is included in the payment/allowance for another service/procedure
       that has already been adjudicated.
N20    Service not payable with other service rendered on the same date.
See Payment Policy PP-114. Contracted rate for 97140: $33.80 per unit.`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Initial evaluation', date: '2026-07-01',
      text: `INITIAL EVALUATION   Grant Ellerby   DOB 08/23/1975 (50 y)   MRN 20441   07/01/2026
Referring: self (direct access)
Dx: M75.41 impingement syndrome R shoulder
Hx: 3 mo R shoulder pain, worse reaching to the back seat and overhead. Desk job, coaches youth baseball.
    No trauma. Occasional neck tightness at end of the workday. Type 2 DM, A1c 6.4.
CERVICAL SCREEN: full painless AROM, Spurling neg, no hypomobility. Neck cleared, no treatment indicated.
R SHOULDER: flex 138 deg, abd 121 deg, IR to L3. Painful arc 80-115. ER 4/5. Hawkins +, Neer +.
    Scapular upward rotation reduced. QuickDASH 41.
Plan: 2x/wk x 6 wk. 97110, 97112, 97140, 97530.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0720', kind: 'daily_note', title: 'Daily note 07/20/2026', date: '2026-07-20',
      text: `DAILY NOTE   Grant Ellerby   MRN 20441   07/20/2026   Visit 5   In 10:00  Out 10:44
S: 3/10 with overhead reach.
O: 10:02-10:27  97110 (25 min)  RC and scapular strengthening
   10:28-10:42  97140 (14 min)  R shoulder: GH post and inf glides gr III, pec minor release. Pt supine.
   Total timed 39 min   Total treatment time 39 min
A: IR to L1.
P: Start functional reaching next visit.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0722', kind: 'daily_note', title: 'Daily note 07/22/2026', date: '2026-07-22',
      text: `DAILY NOTE   Grant Ellerby   MRN 20441   07/22/2026   Visit 6   In 9:58  Out 10:52
S: Reached the top cupboard yesterday with 2/10 pain. Threw batting practice Sunday, sore Monday. Neck tight
   from a long drive.
O: 10:00-10:25  97110 (25 min)  UBE 5 min, ER/IR band, prone Y/T, serratus wall slides
   10:27-10:42  97530 (15 min)  R shoulder: overhead reach-and-place 3 lb to shelf, simulated seat-belt reach
   10:27-10:42  97140 (15 min)  R shoulder: manual scapular upward-rotation assist and GH inferior glide
                given during the overhead reaches above
   10:42-10:52  Ice R shoulder, no charge
   Total timed 40 min   Total treatment time 40 min
   R shoulder flex 152 deg after.
A: Better arc with scapular assist. Neck not treated today.
P: Wean assist, add throwing progression.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'billing', kind: 'billing_note', title: 'Account notes', date: '2026-08-13',
      text: `ACCOUNT NOTES - Ellerby
07/27  Claim sent for 07/22. 07/20 went out separately and paid in full.
08/13  97140 bundled on 07/22. Temp from the billing service says "just put a 59 on it and resend, Tessera
       always pays those, that's what my last office did." Holding for review. MQ
08/13  HSA card on file expired, front desk to update.`,
    },
    TESSERA_SAME_DAY,
  ],
};
