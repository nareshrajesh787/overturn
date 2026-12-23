import type { CaseFile } from '../../core/types.ts';
import { CLINIC, MEDICARE, deniedLine } from '../clinic.ts';

export const maintenance: CaseFile = {
  id: 'maintenance',
  title: "Medicare visits denied because a Parkinson's patient stopped improving",
  claim: {
    id: 'TH-26-0857',
    patient: { name: 'Rosalind Teague', dob: '1951-05-28', memberId: '3IS0-LO7-BZ42' },
    payer: MEDICARE,
    provider: CLINIC.name,
    submittedOn: '2026-08-31',
    lines: [
      deniedLine(1, '2026-08-18', '97112', 2, 'CO-50'),
      deniedLine(2, '2026-08-18', '97116', 1, 'CO-50'),
      deniedLine(3, '2026-08-27', '97112', 1, 'CO-50'),
      deniedLine(4, '2026-08-27', '97116', 1, 'CO-50'),
      deniedLine(5, '2026-08-27', '97530', 1, 'CO-50'),
    ],
  },
  deniedOn: '2026-09-21',
  disputeBy: '2027-01-24',
  today: '2026-10-06',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Medicare review decision', date: '2026-09-21',
      text: `MEDICARE PART B - MEDICAL REVIEW DECISION                         09/21/2026
Provider: TERN HOLLOW PHYSICAL THERAPY
Beneficiary: ROSALIND TEAGUE     Medicare no. 3IS0-LO7-BZ42     Acct TH-26-0857
Dates of service: 08/18/2026, 08/27/2026     Billed: $380.00     Paid: $0.00

CO-50   These are non-covered services because this is not deemed a "medical necessity" by the payer.

Reviewer note: The patient has plateaued. Balance and gait scores on 08/13/2026 are unchanged from
05/14/2026. There is no expectation of further improvement, so continued therapy is not reasonable and
necessary. A home exercise program would be appropriate.

You may request a redetermination within 120 days of receiving this notice. Receipt is presumed to be
5 days after the notice date.`,
    },
    {
      id: 'plan', kind: 'plan_of_care', title: 'Plan of care 07/30/2026', date: '2026-07-30',
      text: `PLAN OF CARE - SKILLED MAINTENANCE PROGRAM   Rosalind Teague   DOB 05/28/1951 (75 y)   MRN 20288
Certification period 07/30/2026 - 10/27/2026
Dx: G20.A2 Parkinson's disease without dyskinesia, with fluctuations; I95.1 orthostatic hypotension
Type/amount/frequency/duration: PT 1 session/day, every 7 to 10 days x 12 weeks. 97112, 97116, 97530

Goals (maintenance): keep Berg at 40/56 or better; keep 5x sit-to-stand under 16 sec; no falls; keep
walking to the dining room with rollator and supervision only.

Why a therapist is needed: response changes with medication timing, and blood pressure drops on standing
during balance work. Level of challenge, cueing and rest have to be decided in the moment. A trial without
therapist visits in July failed (see progress report). Husband runs the daily home program.
Dana Okafor, PT, DPT   07/30/2026

I certify the need for these services furnished under this plan while under my care.
Signed: Rafe Lindqvist-Moore, MD (neurology)     Date: 08/04/2026`,
    },
    {
      id: 'progress', kind: 'progress_report', title: 'Progress report 08/13/2026', date: '2026-08-13',
      text: `PROGRESS REPORT   Rosalind Teague   MRN 20288   08/13/2026
                          05/14/2026   07/09/2026   07/28/2026   08/13/2026
                                                    after 2.5 wk
                                                    home program only
Berg                      41/56        41/56        36/56        41/56
5x sit-to-stand (sec)     14.9         14.8         19.6         15.1
Gait speed (m/s)          0.74         0.75         0.61         0.74
Freezing (per day, log)   1-2          1-2          5-6          2
Falls / near-falls        0 / 0        0 / 0        1 / 2        0 / 0

07/09 - 07/28: therapist visits stopped on purpose. Husband trained, home program done daily per log. She
declined on every measure, with one fall in the bathroom 07/22 (bruised hip, no ED). Three visits since then
brought her back to baseline.

No further gain in Berg or gait speed is expected. The aim is to hold function and slow decline.
Attended a Parkinson's boxing class twice, stopped because of dizziness.
Skilled visits remain necessary to run this program safely.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0818', kind: 'daily_note', title: 'Daily note 08/18/2026', date: '2026-08-18',
      text: `DAILY NOTE   Rosalind Teague   MRN 20288   08/18/2026
S: Took carbidopa-levodopa at 9:30, seen 10:15. "Good morning so far." Husband has a cold, waited in car.
O: BP seated 134/78, standing 1 min 104/62 with lightheadedness. Therapist stopped, seated rest and fluids,
   116/70 before resuming. Swapped floor transitions for seated trunk rotation because of BP.
   97112 28 min: large-amplitude stepping, backward step recovery, dual task naming; mod cues, CGA
   97116 14 min: rollator turns and doorway approach, laser cue trialed; freezing 3 of 8 without, 1 of 8 with
   Total timed 42 min     Total treatment time 42 min (rest time not counted)
A: Same scores expected. Needed PT judgment on BP and on which cue to use; not safe for husband to grade.
P: Send BP log to neurology. Teach husband laser cue once consistent.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0827', kind: 'daily_note', title: 'Daily note 08/27/2026', date: '2026-08-27',
      text: `DAILY NOTE   Rosalind Teague   MRN 20288   08/27/2026
S: Neurology moved midday dose earlier 08/24. No falls. Garden club luncheon next week.
O: BP seated 128/76, standing 118/70, no symptoms.
   97112 17 min: compass stepping with therapist perturbations, CGA; 2 LOB recovered with assist
   97116 15 min: laser cue at doorways, freezing 1 of 10; stride length re-set after new dose timing
   97530 12 min: tub and toilet transfer practice after July fall; hand placement changed
   Total timed 44 min     Total treatment time 44 min
A: Program revised for new medication timing. Holding at baseline.
P: Return 09/04. Husband to observe laser cue.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'policy', kind: 'payer_policy', title: 'Medicare rules: therapy coverage', date: '2026-01-01',
      text: `MEDICARE REFERENCE SHEET - COVERAGE OF OUTPATIENT THERAPY (paraphrased; source after each item)

1. Services must be reasonable and necessary and need the skills of a therapist. [Medicare Benefit Policy
   Manual, Pub. 100-02, ch. 15, sec. 220.2]

2. Rehabilitative therapy: the records should show progress, or an expectation of it, toward goals within a
   reasonable time. [Pub. 100-02, ch. 15, sec. 220.2(C)]

3. Maintenance programs: coverage does not depend on whether the patient can improve. It depends on whether
   the patient needs skilled care to maintain function or to prevent or slow decline.
   [Pub. 100-02, ch. 15, sec. 220.2(D); CMS, Jimmo v. Sebelius Settlement Agreement]

4. A therapist's visits to carry out a maintenance program are covered when the patient's condition or the
   complexity of the program means it can only be done safely and effectively by a therapist. If the patient
   or a caregiver can carry it out safely, those visits are not covered.
   [Pub. 100-02, ch. 15, sec. 220.2(D)]

5. A redetermination request is due 120 days after the notice is received; receipt is presumed 5 days after
   the notice date. [42 CFR 405.942(a)]`,
    },
  ],
};
