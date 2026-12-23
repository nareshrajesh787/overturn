import type { CaseFile } from '../../core/types.ts';
import { CLINIC_B, line } from './clinic.ts';

export const h6: CaseFile = {
  id: 'h6',
  title: 'Late June Medicare visits denied over progress report timing',
  claim: {
    id: 'SB-40613',
    // Medicare numbers never use S, L, O, I, B or Z, so this cannot be anyone's.
    patient: { name: 'Leopold Anders', dob: '1950-03-08', memberId: '4LS0-IO6-SB73' },
    payer: 'Medicare Part B',
    provider: CLINIC_B,
    submittedOn: '2026-07-02',
    lines: [
      line(1, '2026-06-25', '97110', 1, 'CO-16', ['N393']),
      line(2, '2026-06-25', '97112', 1, 'CO-16', ['N393']),
      line(3, '2026-06-25', '97116', 1, 'CO-16', ['N393']),
      line(4, '2026-06-29', '97112', 2, 'CO-16', ['N393']),
      line(5, '2026-06-29', '97530', 1, 'CO-16', ['N393']),
    ],
  },
  deniedOn: '2026-08-17',
  disputeBy: '2026-12-20',
  today: '2026-09-30',
  docs: [
    {
      id: 'review', kind: 'denial_letter', title: 'Medicare review result', date: '2026-08-17',
      text: `MEDICARE PART B                    RESULT OF RECORDS REVIEW                    08/17/2026
SALTMARSH BAY REHABILITATION       ACCT SB-40613
LEOPOLD ANDERS                     4LS0-IO6-SB73

06/25/2026   97110 GP 1, 97112 GP 1, 97116 GP 1     $168.00     CO-16  N393
06/29/2026   97112 GP 2, 97530 GP 1                 $183.00     CO-16  N393

N393: Missing progress notes/report.
Reviewer: Start of care 05/11/2026, two appointments per week. By our count the 10th visit was 06/15/2026, so a
progress report was due no later than 06/22/2026. The report received is dated 06/25/2026 and is late. Visits
after the due date are not payable.

A redetermination may be requested within 120 days of receipt of this notice, presumed to be 5 days after its date.`,
    },
    {
      id: 'attendance', kind: 'billing_note', title: 'Appointment export', date: '2026-07-01',
      text: `appt_date,weekday,status,provider,comment
05/11/2026,Mon,ARRIVED,Dale,initial evaluation
05/14/2026,Thu,ARRIVED,Dale,
05/18/2026,Mon,ARRIVED,Dale,
05/21/2026,Thu,CANCELLED,Dale,patient ill - not seen
05/25/2026,Mon,CLOSED,,Memorial Day - no appointment made
05/28/2026,Thu,ARRIVED,Dale,
06/01/2026,Mon,ARRIVED,Dale,new walker delivered
06/04/2026,Thu,CANCELLED,Dale,ride did not come - not seen
06/08/2026,Mon,ARRIVED,Dale,
06/11/2026,Thu,ARRIVED,Dale,
06/15/2026,Mon,ARRIVED,Dale,
06/18/2026,Thu,ARRIVED,Dale,
06/22/2026,Mon,ARRIVED,Dale,
06/25/2026,Thu,ARRIVED,Dale,
06/29/2026,Mon,ARRIVED,Dale,
rows: 15   arrived: 12   cancelled: 2   closed: 1`,
    },
    {
      id: 'poc', kind: 'plan_of_care', title: 'Plan of care, May', date: '2026-05-11',
      text: `PLAN OF CARE                                    05/11/2026 through 08/08/2026
Anders, Leopold    DOB 03/08/1950 (76 y)    Chart 7868
Dx G62.9 polyneuropathy, R26.81 unsteadiness on feet
2x/week x 12 weeks: 97110, 97112, 97116, 97530
Start: Berg 38/56, gait 0.61 m/s, 3 falls since January. Goals: Berg 48/56, 0.9 m/s, no falls.
Sunniva Dale, PT, NCS  05/11/2026
Certified: Harriet Quennell, MD  05/15/2026`,
    },
    {
      id: 'report', kind: 'progress_report', title: 'Progress report, June', date: '2026-06-25',
      text: `PROGRESS REPORT                                 Written 06/25/2026
Anders, Leopold    Chart 7868                   Covers 05/11/2026 to 06/22/2026

Berg             38/56  ->  44/56
Gait speed       0.61   ->  0.78 m/s
Falls            3 since January at start  ->  none since start of care
Foot clearance   catches L toe 6 of 10 steps  ->  2 of 10

He tolerates harder balance tasks and has cut down on furniture walking. Vibration sense is still absent at both
ankles, so he relies on vision, and progress in dim light is slow. Skilled gait and balance training should
continue to reach the plan goals. No change to the plan.

Report completed at the visit after the reporting period closed. Clinic was short a therapist that week.
Sunniva Dale, PT, NCS`,
    },
    {
      id: 'tx-0625', kind: 'daily_note', title: 'Treatment note 06/25/2026', date: '2026-06-25',
      text: `TREATMENT NOTE  06/25/2026   Anders, Leopold   Chart 7868
97110   ankle and hip strengthening, sit to stand 3x8                            16 min
97112   foam, narrow base, lights dimmed, CGA                                    15 min
97116   rollator to cane trial 150 ft x 3, cue for L toe clearance               12 min
Total timed 43 min    Total treatment time 43 min
Progress report written today. Asked about swimming, OK with a rail.             Sunniva Dale, PT, NCS`,
    },
    {
      id: 'tx-0629', kind: 'daily_note', title: 'Treatment note 06/29/2026', date: '2026-06-29',
      text: `TREATMENT NOTE  06/29/2026   Anders, Leopold   Chart 7868
97112   stepping strategies, uneven surface, dual task counting, CGA to min A    27 min
97530   carrying a plate and cup with cane, low cupboard reach                   15 min
Total timed 42 min    Total treatment time 42 min
One loss of balance, assisted. Daughter to fit night lights.                     Sunniva Dale, PT, NCS`,
    },
    {
      id: 'rules', kind: 'payer_policy', title: 'Medicare rules: progress reports', date: '2026-01-01',
      text: `MEDICARE REFERENCE SHEET. PROGRESS REPORTS IN OUTPATIENT THERAPY (paraphrased)
Source for all items: Medicare Benefit Policy Manual, Pub. 100-02, ch. 15, secs. 220 and 220.3(D)

- A progress report is due at least once every 10 treatment days. The first period starts on the first day of the
  episode, even if that day was only an evaluation.
- A treatment day is a calendar day on which the patient is evaluated or treated. Holidays, sick days and other
  absences are not treatment days and do not count.
- A report not written by the end of the period must be written within 7 calendar days after the period ends.
- The report must be written by the therapist, not by an assistant alone.
- Redetermination: 120 days from receipt, presumed 5 days after the notice date. [42 CFR 405.942(a)]`,
    },
  ],
};
