import type { CaseFile } from '../../core/types.ts';
import { CLINIC, NORWICK, deniedLine } from '../clinic.ts';

export const skilledNeed: CaseFile = {
  id: 'skilled-need',
  title: 'Two August visits denied as not medically necessary after knee replacement',
  claim: {
    id: 'TH-26-0811',
    patient: { name: 'Walter Brennick', dob: '1968-04-17', memberId: 'NMH40718822' },
    payer: NORWICK,
    provider: CLINIC.name,
    submittedOn: '2026-08-10',
    lines: [
      deniedLine(1, '2026-08-04', '97110', 2, 'CO-50'),
      deniedLine(2, '2026-08-04', '97140', 1, 'CO-50'),
      deniedLine(3, '2026-08-06', '97110', 1, 'CO-50'),
      deniedLine(4, '2026-08-06', '97140', 1, 'CO-50'),
      deniedLine(5, '2026-08-06', '97530', 1, 'CO-50'),
    ],
  },
  deniedOn: '2026-08-28',
  disputeBy: '2027-02-24',
  today: '2026-09-14',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Norwick Mutual denial letter', date: '2026-08-28',
      text: `NORWICK MUTUAL HEALTH
Clinical Claim Review                                              08/28/2026

Tern Hollow Physical Therapy
Re: Walter Brennick     Member ID NMH40718822     Claim TH-26-0811
Dates of service: 08/04/2026 and 08/06/2026       Amount billed: $370.00

Dear Provider:

We reviewed the claim above and cannot approve payment. Reason code CO-50: these are non-covered services
because this is not deemed a "medical necessity" by the payer.

Reviewer comment: Member is 8 weeks after right total knee replacement and has completed 12 therapy visits.
The information available with the claim does not show continued measurable progress. The exercises listed
appear to be general conditioning that the member could perform independently or at a fitness facility.

No clinical records were requested or reviewed for this decision.

You may appeal in writing within 180 days of the date of this letter. Include the clinical records that
support your position. See Clinical Policy REH-02.

Norwick Mutual Health, Provider Appeals, PO Box 5150`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Initial evaluation, right knee', date: '2026-06-23',
      text: `TERN HOLLOW PHYSICAL THERAPY - INITIAL EVALUATION
Patient: Walter Brennick    DOB 04/17/1968 (58 y)    MRN 20418
Date: 06/23/2026            Referring: Colm Aldergate, MD (orthopedics)
Dx: Z47.1 aftercare following joint replacement; Z96.651 presence of right artificial knee joint

HISTORY
R total knee arthroplasty 06/09/2026, uncomplicated. Home w/ spouse, 14 stairs to bedroom, one rail.
Works as an HVAC technician: ladders, crawl spaces, carries tools up to 40 lb. Off work.
PMH: HTN (controlled), remote L wrist fx. Meds: lisinopril, acetaminophen prn. Allergic to adhesive tape.
Prior level: independent, no device, full duty.

OBJECTIVE
R knee AROM: flexion 78 deg, extension lacks 12 deg          L knee 0-134
Quad strength R 3+/5, 10 deg extensor lag on SLR              L 5/5
Girth mid-patella R 44.5 cm, L 41.0 cm
TUG 19.4 sec with rolling walker
30-second chair stand: 5 reps, uses arms
Stairs: step-to pattern, rail + SBA
LEFS 24/80
Incision clean and dry, staples out 06/22. Homans neg. Calf supple.

ASSESSMENT
Expected early post-op presentation; stiffness greater than typical at 2 weeks. Good rehab potential.

GOALS (12 weeks)
1. R knee AROM 0-120 deg for crawl-space kneeling and ladder work.
2. TUG under 10 sec, no device.
3. Reciprocal stairs carrying 40 lb without rail.
4. LEFS 60/80 or better.

PLAN: 2x/week for 12 weeks. 97110, 97140, 97530, 97116, modalities prn.
Dana Okafor, PT, DPT   06/23/2026`,
    },
    {
      id: 'note-0721', kind: 'daily_note', title: 'Daily note 07/21/2026', date: '2026-07-21',
      text: `DAILY NOTE   Walter Brennick   MRN 20418   07/21/2026   Visit 9
S: "Felt like I didn't get anywhere this week." Missed last Thursday, truck in the shop. Pain 4/10 after
stairs. Asked about parking validation - sent to front desk.
O: R knee flexion 98 deg, same as 07/14. Mild warmth, no erythema.
   97110 24 min: bike seat 6, quad sets, SAQ 2 lb, heel slides w/ strap
   97140 14 min: patellar and tibiofemoral mobs gr III
   Total timed 38 min   Total treatment time 38 min
A: Flat week for ROM. Effusion is the limiter. Reduce closed-chain volume, more edema control.
P: Continue 2x/wk.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'progress', kind: 'progress_report', title: 'Progress report, visit 13', date: '2026-08-04',
      text: `PROGRESS REPORT   Walter Brennick   MRN 20418
Report date 08/04/2026     Visit 13     Reporting period 06/23/2026 - 08/04/2026

MEASURE                       06/23/2026         08/04/2026          GOAL
R knee flexion AROM           78 deg             112 deg             120 deg
R knee extension              lacks 12 deg       lacks 3 deg         0 deg
Quad strength                 3+/5               4/5                 5/5
Extensor lag                  10 deg             2 deg               none
TUG                           19.4 sec (RW)      11.2 sec (no AD)    under 10 sec
30-sec chair stand            5 reps, arms       11 reps, no arms    14 reps
Stairs                        step-to, rail      reciprocal up,      reciprocal,
                                                 step-to down        40 lb, no rail
LEFS                          24/80              47/80               60/80

Attendance 13 of 14 scheduled. HEP log reviewed, compliant about 5 days/week.

CLINICAL SUMMARY
Gains in every measure since the start of care. Eccentric quad control on descent and the last degrees of
extension are what still keep him from ladder work. Continued skilled care is needed for end-range joint
mobilization, which he cannot do himself, and to progress loading against the effusion response: swelling
returned on 07/14 and 07/28 when load was advanced, and the program was changed both times.

Return to full duty tentatively 09/21/2026. Pt has joined a gym and will use the bike there on off days.

PLAN: Continue 2x/week x 4 weeks, then reassess for discharge to independent program.
Dana Okafor, PT, DPT   08/04/2026`,
    },
    {
      id: 'note-0804', kind: 'daily_note', title: 'Daily note 08/04/2026', date: '2026-08-04',
      text: `DAILY NOTE   Walter Brennick   MRN 20418   08/04/2026   Visit 13
S: Pain 2/10. Went down the basement stairs "one at a time, still don't trust it." Daughter's wedding on the 15th.
O: See progress report of today for measures. Effusion trace (was 1+ on 07/28).
   97110 26 min: leg press 70 lb, eccentric step-downs 4 in, TKE; load held at 70 lb after girth check
        (R 42.0 cm). Verbal and tactile cues for hip drop on step-downs.
   97140 14 min: tibiofemoral post glide gr IV at end-range flexion, patellar sup glide. Flexion 108 before,
        112 after.
   Total timed 40 min   Total treatment time 40 min
A: Responds to end-range mobilization within session. Not ready to load step-downs without PT monitoring.
P: Raise step to 6 in next visit if effusion stays trace.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0806', kind: 'daily_note', title: 'Daily note 08/06/2026', date: '2026-08-06',
      text: `DAILY NOTE   Walter Brennick   MRN 20418   08/06/2026   Visit 14
S: No increase in swelling after last visit. Pain 2/10. Asked for a copy of his exercise sheet.
O: Effusion trace. Knee extension lacks 2 deg.
   97110 16 min: leg press advanced to 80 lb, single-leg bridge
   97140 12 min: tibiofemoral AP glide gr IV for terminal extension
   97530 15 min: 6 in eccentric step-down and simulated ladder climb with 15 lb tool bag. Therapist corrected
        knee valgus on 6 of 10 reps in set 1, 2 of 10 by set 3.
   Total timed 43 min   Total treatment time 43 min
A: Load tolerated after effusion check. Valgus under load needs correction by PT; unsafe on a ladder at present.
P: Ladder sim w/ 25 lb next week if form holds.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'policy', kind: 'payer_policy', title: 'Norwick clinical policy REH-02', date: '2026-01-01',
      text: `NORWICK MUTUAL HEALTH - CLINICAL POLICY REH-02
Outpatient Physical Therapy: Medical Necessity          Effective 01/01/2026

Physical therapy is medically necessary when ALL of the following are met:
  A. The records show objective, measurable improvement compared with the start of care, or the reasons
     progress was slower than expected.
  B. The treatment requires the skills of a licensed therapist. Examples: joint mobilization, correcting
     movement faults, and changing load or technique based on the patient's response.
  C. Functional goals remain that can be reached in a predictable time.

Not covered: general fitness or conditioning, and repetitive exercise the member can safely do alone.

There is no fixed visit limit for joint replacement. A visit count by itself is not a reason to deny.

Appeals: written, within 180 days of the denial, with an evaluation or progress report AND the treatment
note for each date of service under appeal. Dates without a treatment note will be upheld.`,
    },
  ],
};
