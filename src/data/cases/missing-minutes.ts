import type { CaseFile } from '../../core/types.ts';
import { BRINDLE, CLINIC, deniedLine } from '../clinic.ts';
import { BRINDLE_TIMED_CODES } from '../policies.ts';

export const missingMinutes: CaseFile = {
  id: 'missing-minutes',
  title: 'September visit denied after records review, ankle patient',
  claim: {
    id: 'TH-26-0907',
    patient: { name: 'Ingrid Solheim', dob: '1993-07-07', memberId: 'BSE-2251-9040' },
    payer: BRINDLE,
    provider: CLINIC.name,
    submittedOn: '2026-09-04',
    lines: [
      deniedLine(1, '2026-09-02', '97110', 2, 'CO-16', ['N237']),
      deniedLine(2, '2026-09-02', '97140', 1, 'CO-16', ['N237']),
      deniedLine(3, '2026-09-02', '97530', 1, 'CO-16', ['N237']),
    ],
  },
  deniedOn: '2026-09-25',
  disputeBy: '2027-01-23',
  today: '2026-10-08',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Brindle claim decision', date: '2026-09-25',
      text: `BRINDLE STATE EMPLOYEES PLAN                      CLAIM DECISION                      09/25/2026
Provider: Tern Hollow Physical Therapy
Member: Ingrid Solheim         ID BSE-2251-9040      Claim TH-26-0907      DOS 09/02/2026

CODE        UNITS    BILLED     PAID     REASON
97110 GP    2        124.00      0.00    CO-16  N237
97140 GP    1         58.00      0.00    CO-16  N237
97530 GP    1         68.00      0.00    CO-16  N237

CO-16   Claim/service lacks information or has submission/billing error(s).
N237    Incomplete/invalid patient medical record for this service.

The treatment note received does not contain every element listed in Therapy Billing Guide section T-2.
You may send complete records within 120 days of this decision.`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Initial evaluation', date: '2026-08-17',
      text: `INITIAL EVALUATION   Ingrid Solheim   DOB 07/07/1993 (33 y)   MRN 20502   08/17/2026
Referring: Colm Aldergate, MD
Dx: S93.401D sprain of unspecified ligament R ankle, subsequent
Hx: Inversion injury on a trail 08/02/2026, XR neg. 2nd ankle sprain R in 3 years. School librarian, runs.
R ankle: DF knee ext 4 deg (L 12), figure-8 swelling 53.0 cm (L 51.2), ant drawer mild laxity. SL balance 6 sec.
FAAM-ADL 61%. Plan: 2x/wk x 6 wk, 45 to 60 min visits. 97110, 97112, 97140, 97530.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0831', kind: 'daily_note', title: 'Daily note 08/31/2026', date: '2026-08-31',
      text: `DAILY NOTE   Ingrid Solheim   MRN 20502   08/31/2026   Visit 4
S: Walked 1 mile, ache 2/10 after.
O: DF 8 deg.
   97110 28 min: band 4-way, calf raise, bike
   97140 12 min: talocrural post glide gr III
   97530 14 min: step-down, uneven surface walk
   Total timed 54 min    Total treatment time 54 min
A: Progressing.
P: Add hopping prep.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0902', kind: 'daily_note', title: 'Daily note 09/02/2026', date: '2026-09-02',
      text: `DAILY NOTE   Ingrid Solheim   MRN 20502   09/02/2026   Visit 5
S: First week back with students. Stiff by 3 pm, 2/10. Brace rubbing at lateral malleolus.
O: DF 9 deg. Figure-8 51.9 cm. SL balance 21 sec.
   97110: band 4-way green, SL calf raise 3x12, bike warm-up, soleus stretch
   97140: talocrural post glide gr III-IV, subtalar lateral glide
   97530: 6 in step-down, carry 15 lb on ramp, squat to low shelf
   Total timed ____ min    Total treatment time ____ min
A: Balance much better. Good tolerance, no increase in pain.
P: Begin double-leg hop next visit. Padding for brace.
Dana Okafor, PT, DPT      Signed 09/02/2026 16:41`,
    },
    {
      id: 'account', kind: 'billing_note', title: 'Account notes', date: '2026-10-01',
      text: `ACCOUNT NOTES - Solheim
09/02  Check-in 3:02, check-out 3:59. Appointment type: 45 min follow-up. Copay $15.
09/04  Billed 4 units from Dana's charge slip.
10/01  Denied for records. Front desk suggests we just write in 54 min like the visit before, or use the
       check-in times. Dana is in clinic Mon/Wed/Fri. MQ`,
    },
    BRINDLE_TIMED_CODES,
  ],
};
