import type { CaseFile } from '../../core/types.ts';
import { CLINIC_B, line } from './clinic.ts';

export const h3: CaseFile = {
  id: 'h3',
  title: 'July hip replacement visit denied for missing claim information',
  claim: {
    id: 'SB-40791',
    patient: { name: 'Imelda Farrant', dob: '1947-05-22', memberId: 'SCA7702315' },
    payer: 'Stonecrop Medicare Advantage',
    provider: CLINIC_B,
    submittedOn: '2026-07-13',
    lines: [
      line(1, '2026-07-08', '97110', 2, 'CO-16', ['N822']),
      line(2, '2026-07-08', '97140', 1, 'CO-16', ['N822']),
      line(3, '2026-07-08', '97530', 1, 'CO-16', ['N822']),
    ],
  },
  deniedOn: '2026-07-29',
  disputeBy: '2026-11-26',
  today: '2026-08-19',
  docs: [
    {
      id: 'remit', kind: 'denial_letter', title: 'Stonecrop remittance', date: '2026-07-29',
      text: `STONECROP MEDICARE ADVANTAGE            PROVIDER REMITTANCE            07/29/2026
SALTMARSH BAY REHABILITATION            CLAIM SB-40791
MEMBER IMELDA FARRANT                   ID SCA7702315

SVC DATE     PROC    MOD   QTY    CHARGE    PAID   GRP-RSN   REMARK
07/08/2026   97110   GP     2     110.00    0.00   CO-16     N822
07/08/2026   97140   GP     1      53.00    0.00   CO-16     N822
07/08/2026   97530   GP     1      65.00    0.00   CO-16     N822

CO-16  Claim/service lacks information or has submission/billing error(s).
N822   Missing procedure modifier(s).

The claim was compared with the treatment record you sent. The whole claim is held until every line is
reported correctly. See Therapy Claims Manual section 5.`,
    },
    {
      id: 'intake', kind: 'evaluation', title: 'Evaluation, left hip', date: '2026-06-17',
      text: `EVALUATION 06/17/2026    Farrant, Imelda    DOB 05/22/1947 (79 y)    Chart 7902
Dx Z47.1, Z96.642  aftercare, left total hip arthroplasty 06/01/2026 (posterior approach)
Lives with sister. Quilter, wants to kneel to cut fabric. Precautions: no flexion past 90 deg x 6 wk.
L hip abduction 2+/5. TUG 24.3 sec with RW. 6MWT 148 m. Sit to stand needs arms.
Plan 2x/week x 10 weeks: 97110, 97140, 97530, 97116. PTA may carry out exercise and activity portions.
PT of record: Rowan Achebe, PT, DPT`,
    },
    {
      id: 'flow-0708', kind: 'daily_note', title: 'Visit record 07/08/2026', date: '2026-07-08',
      text: `VISIT RECORD   07/08/2026   Farrant, Imelda   Chart 7902   Visit 6

CODE    WHAT WAS DONE                                          PT MIN   PTA MIN   ALL
97140   L hip: soft tissue lateral thigh, long-axis distraction   15        0     15 min
97110   Clamshell, bridge, standing abd, heel raise, NuStep        0       25     25 min
97530   Sit to stand from 19 in, car transfer practice             3       12     15 min
                                                                 ----     ----
Total timed 55 min        Total treatment time 55 min             18       37

PT showed the car transfer for the first 3 min, then left to see another patient. PTA did the remaining 12
min. PT was in the building all session. Precautions kept. Pain 2/10 before and after.
TUG 17.8 sec with SPC.

Rowan Achebe, PT, DPT            Keiko Salvatore, PTA`,
    },
    {
      id: 'usage', kind: 'billing_note', title: 'Therapy usage check', date: '2026-08-04',
      text: `Benefit check 08/04/2026, Farrant
PT and SLP allowed so far in 2026: $1,312.40       Threshold 2026: $2,480.00
Copay $20 per visit, collected 07/08.

Office log
08/04  N822, they want a modifier but do not say which one. Ideas on the board: KX? 59 on the 97140? Resend with
       both and see what sticks?
08/04  Her sister called about the parking lot light.`,
    },
    {
      id: 'manual', kind: 'payer_policy', title: 'Stonecrop therapy claims manual', date: '2026-01-01',
      text: `STONECROP MEDICARE ADVANTAGE. THERAPY CLAIMS MANUAL, section 5: Modifiers. Edition 01/01/2026.
Stonecrop follows Original Medicare for the items below.

5.1  GP goes on every physical therapy line.
5.2  KX goes on lines above the yearly therapy threshold ($2,480 in 2026 for PT and SLP combined) when the care
     is medically necessary. Do not report it below the threshold. [Medicare Claims Processing Manual, Pub.
     100-04, ch. 5, sec. 10.3]
5.3  CQ goes, next to GP, on each line furnished in whole or in part by a physical therapist assistant.
     [Pub. 100-04, ch. 5, sec. 20.1] "In part" means the assistant, working separately from the therapist,
     gave more than 10 percent of the minutes of that service. For the last unit of the day CQ is not needed if
     the therapist personally gave 8 minutes or more of it. [42 CFR 410.60(a)(4)] Lines furnished only by the
     therapist do not carry CQ.
5.4  Lines with CQ are paid at 85 percent of the usual rate.
5.5  59 or an X modifier is for services our edits bundle. We have no edit between 97140, 97110 and 97530.
5.6  To add or remove a modifier send a corrected claim within 120 days of the remittance. If any line is still
     wrong the whole claim is returned. An appeal letter cannot change a claim line.

Rates per unit before 5.4: 97110 $29.00, 97140 $27.50, 97530 $35.00. Copays are not deducted from provider
payments on this product.`,
    },
  ],
};
