import type { CaseFile } from '../../core/types.ts';
import { BRINDLE, CLINIC, deniedLine, paidLine } from '../clinic.ts';
import { BRINDLE_TIMED_CODES } from '../policies.ts';

export const tooManyUnits: CaseFile = {
  id: 'too-many-units',
  title: 'Two codes denied for number of services, frozen shoulder patient',
  claim: {
    id: 'TH-26-0846',
    patient: { name: 'Joyelle Marchetti', dob: '1987-01-26', memberId: 'BSE-2204-7713' },
    payer: BRINDLE,
    provider: CLINIC.name,
    submittedOn: '2026-08-24',
    lines: [
      deniedLine(1, '2026-08-19', '97110', 2, 'CO-151', ['N362']),
      deniedLine(2, '2026-08-19', '97530', 2, 'CO-151', ['N362']),
      paidLine(3, '2026-08-19', '97140', 1, 2960),
      paidLine(4, '2026-08-19', 'G0283', 1, 1240),
    ],
  },
  deniedOn: '2026-09-09',
  disputeBy: '2027-01-07',
  today: '2026-09-28',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Brindle claim decision', date: '2026-09-09',
      text: `BRINDLE STATE EMPLOYEES PLAN                      CLAIM DECISION                      09/09/2026
Provider: Tern Hollow Physical Therapy
Member: Joyelle Marchetti      ID BSE-2204-7713      Claim TH-26-0846      DOS 08/19/2026

CODE        UNITS    BILLED     PAID     REASON
97110 GP    2        124.00      0.00    CO-151  N362
97530 GP    2        136.00      0.00    CO-151  N362
97140 GP    1         58.00     29.60    CO-45
G0283 GP    1         32.00     12.40    CO-45

CO-151  Payment adjusted because the payer deems the information submitted does not support this
        many/frequency of services.
N362    The number of Days or Units of Service exceeds our acceptable maximum.

The treatment note sent with the claim was reviewed. See Therapy Billing Guide, sections T-1 and T-4.
Contracted rates: 97110 $30.20 per unit; 97530 $35.10 per unit.`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Initial evaluation', date: '2026-07-28',
      text: `INITIAL EVALUATION   Joyelle Marchetti   DOB 01/26/1987 (39 y)   MRN 20489   07/28/2026
Referring: Anselm Pryce, DO
Dx: M75.02 adhesive capsulitis L shoulder
Hx: 5 mo gradual loss of motion, sleeps poorly. Payroll clerk. Hypothyroid. Cortisone injection 07/15.
L shoulder PROM: flex 96, abd 71, ER 12, IR 28 deg. Capsular pattern. Strength 4/5 in range. SPADI 68.
Plan: 2x/wk x 8 wk. 97110, 97140, 97530, e-stim for pain prn. Usual visit 60 min.
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'note-0819', kind: 'daily_note', title: 'Daily note 08/19/2026', date: '2026-08-19',
      text: `DAILY NOTE   Joyelle Marchetti   MRN 20489   08/19/2026   Visit 7   In 1:00  Out 2:08
S: Slept through the night twice. Can hook bra in front, not behind. 5/10 at end range.
O: L shoulder PROM flex 118, ER 24 deg.
   97110  24 min  pulleys, wand flex/ER, sleeper stretch, low-row
   97140  12 min  GH inferior and posterior glides gr III-IV
   97530  16 min  reach to shelf at eye level, simulated dressing and hair-washing
   G0283  12 min  IFC with moist heat L shoulder, seated, unattended
   Total timed 52 min      Total treatment time 64 min
A: ER gaining 6 deg in 2 wk. Tolerates grade IV.
P: Continue. Ask about home pulley.
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'slip', kind: 'billing_note', title: 'Charge slip 08/19/2026', date: '2026-08-19',
      text: `CHARGE SLIP       08/19/2026       Marchetti, Joyelle       PT: LA
 [x] 97110   units  2
 [x] 97140   units  1
 [x] 97530   units  2
 [x] G0283   units  1
Copay $15 pd card      Next appt 08/21 1:00
Entered 08/24 by temp. Note on slip: "over an hour so I rounded up"`,
    },
    {
      id: 'account', kind: 'billing_note', title: 'Account notes', date: '2026-09-15',
      text: `ACCOUNT NOTES - Marchetti
08/24  Claim and note sent together, Brindle asks for notes over 4 units.
09/15  97110 and 97530 zero paid. 97140 and G0283 paid. Pt called about EOB, told her no balance.
09/15  Other Brindle visits (08/12, 08/14, 08/21) paid as billed at 4 timed units, 58 to 60 min each. MQ`,
    },
    BRINDLE_TIMED_CODES,
  ],
};
