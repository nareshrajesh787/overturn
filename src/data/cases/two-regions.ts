import type { CaseFile } from '../../core/types.ts';
import { CLINIC, TESSERA, deniedLine, paidLine } from '../clinic.ts';
import { TESSERA_SAME_DAY } from '../policies.ts';

export const twoRegions: CaseFile = {
  id: 'two-regions',
  title: 'Manual therapy bundled into therapeutic activities, car accident patient',
  claim: {
    id: 'TH-26-0722',
    patient: { name: 'Odalys Fenwick', dob: '1984-02-11', memberId: 'TSA-55170934' },
    payer: TESSERA,
    provider: CLINIC.name,
    submittedOn: '2026-07-20',
    lines: [
      paidLine(1, '2026-07-14', '97530', 1, 3710),
      deniedLine(2, '2026-07-14', '97140', 1, 'CO-97', ['N20']),
      paidLine(3, '2026-07-14', '97110', 1, 3225),
      paidLine(4, '2026-07-16', '97530', 1, 3710),
      deniedLine(5, '2026-07-16', '97140', 1, 'CO-97', ['N20']),
      paidLine(6, '2026-07-16', '97110', 1, 3225),
    ],
  },
  deniedOn: '2026-07-31',
  disputeBy: '2027-01-27',
  today: '2026-08-18',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Tessera remittance detail', date: '2026-07-31',
      text: `TESSERA HEALTH ALLIANCE          EXPLANATION OF PAYMENT          07/31/2026
Provider: Tern Hollow Physical Therapy         Claim TH-26-0722
Member: Odalys Fenwick                         ID TSA-55170934

DATE        CODE       UNITS   BILLED    PAID     CODES
07/14/2026  97530 GP   1       68.00     37.10    CO-45
07/14/2026  97140 GP   1       58.00      0.00    CO-97  N20
07/14/2026  97110 GP   1       62.00     32.25    CO-45
07/16/2026  97530 GP   1       68.00     37.10    CO-45
07/16/2026  97140 GP   1       58.00      0.00    CO-97  N20
07/16/2026  97110 GP   1       62.00     32.25    CO-45

CO-97  The benefit for this service is included in the payment/allowance for another service/procedure
       that has already been adjudicated.
N20    Service not payable with other service rendered on the same date.
See Payment Policy PP-114. Contracted rate for 97140: $33.80 per unit.`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Initial evaluation', date: '2026-06-30',
      text: `INITIAL EVALUATION   Odalys Fenwick   DOB 02/11/1984 (42 y)   MRN 20433   06/30/2026
Referring: Priscilla Vane, NP
Dx: S13.4XXD cervical sprain, subsequent; S83.411D sprain of MCL R knee, subsequent
Hx: Rear-ended at a light 06/12/2026, belted driver, R knee hit the console. ED films neg. Auto med-pay
    exhausted per pt 06/26. Florist, stands all day, lifts buckets to 35 lb. Migraines, otherwise healthy.
CERVICAL: rot L 48 deg, R 61 deg; hypomobile L C4-6; NDI 38%. Neuro screen intact.
R KNEE: AROM 3-118 deg, valgus stress 30 deg gr I laxity w/ pain, quad 4-/5. Squat painful at 60 deg.
    Single-leg stance R 8 sec, L 30 sec.
Plan: 2x/wk x 6 wk. 97140 for cervical spine, 97530 for lifting/squatting re R knee, 97110 both.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0714', kind: 'daily_note', title: 'Daily note 07/14/2026', date: '2026-07-14',
      text: `DAILY NOTE   Odalys Fenwick   MRN 20433   07/14/2026   Visit 4   In 9:02  Out 9:50
S: Neck stiff turning to check mirrors, 4/10. Knee sore after a wedding setup. Took ibuprofen at 7.
O: 9:04-9:18  97140 (14 min)  Cervical spine: L C4-6 lateral glides gr III-IV, suboccipital release.
              Rot L 52 deg before, 60 deg after. Pt supine.
   9:19-9:34  97530 (15 min)  R knee: squat-to-lift with 15 lb bucket floor to bench, step and pivot with load.
              Cues for valgus. Pain 2/10 at 80 deg.
   9:35-9:47  97110 (12 min)  Quad and hip abd strengthening, deep neck flexor holds 10 x 10 sec
   Total timed 41 min   Total treatment time 41 min
A: Good response. Lift form improving.
P: Continue. Bring work shoes.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0716', kind: 'daily_note', title: 'Daily note 07/16/2026', date: '2026-07-16',
      text: `DAILY NOTE   Odalys Fenwick   MRN 20433   07/16/2026   Visit 5   In 4:00  Out 4:47
S: Neck looser for a day after last visit. HA yesterday, usual migraine. Brought work shoes.
O: 4:02-4:17  97140 (15 min)  Cervical/upper thoracic: C5-6 lateral glide, T1-3 PA mobs gr III. Rot L 63 deg after.
   4:18-4:34  97530 (16 min)  R knee: 25 lb bucket carry 40 ft x 4, squat to 90 deg, kneel-to-stand from floor pad.
   4:35-4:45  97110 (10 min)  Lateral band walks, SL bridge
   Total timed 41 min   Total treatment time 41 min
A: Knee tolerates 25 lb. Neck rotation near functional.
P: Recheck NDI next week.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'billing', kind: 'billing_note', title: 'Account notes', date: '2026-08-03',
      text: `ACCOUNT NOTES - Fenwick
07/02  Copay waived first visit per intake error, adj $30. Fixed going forward.
07/20  Claim sent. Scrubber gave no warnings (Tessera edit table was not loaded after June update).
08/03  EOP posted. Both 97140s zero paid. Not sure why, we never see this with Medicare. MQ
08/03  Pt asked for itemized receipt for the auto carrier - mailed.`,
    },
    TESSERA_SAME_DAY,
  ],
};
