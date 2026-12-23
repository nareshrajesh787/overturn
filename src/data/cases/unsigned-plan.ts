import type { CaseFile } from '../../core/types.ts';
import { CLINIC, MEDICARE, deniedLine } from '../clinic.ts';

export const unsignedPlan: CaseFile = {
  id: 'unsigned-plan',
  title: 'March Medicare visits denied over plan of care certification',
  claim: {
    id: 'TH-26-0319',
    patient: { name: 'Harold Vantongeren', dob: '1944-09-08', memberId: '2OL0-SB5-ZI18' },
    payer: MEDICARE,
    provider: CLINIC.name,
    submittedOn: '2026-03-24',
    lines: [
      deniedLine(1, '2026-03-17', '97110', 2, 'CO-16', ['N238']),
      deniedLine(2, '2026-03-17', '97116', 1, 'CO-16', ['N238']),
      deniedLine(3, '2026-03-19', '97110', 1, 'CO-16', ['N238']),
      deniedLine(4, '2026-03-19', '97112', 1, 'CO-16', ['N238']),
      deniedLine(5, '2026-03-19', '97116', 1, 'CO-16', ['N238']),
    ],
  },
  deniedOn: '2026-06-12',
  disputeBy: '2026-10-15',
  today: '2026-07-07',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Medicare review decision', date: '2026-06-12',
      text: `MEDICARE PART B - POST-SUBMISSION REVIEW DECISION                 06/12/2026
Provider: TERN HOLLOW PHYSICAL THERAPY
Beneficiary: HAROLD VANTONGEREN     Medicare no. 2OL0-SB5-ZI18     Acct TH-26-0319
Dates of service: 03/17/2026, 03/19/2026     Billed: $370.00     Paid: $0.00

CO-16   Claim/service lacks information or has submission/billing error(s).
N238    Incomplete/invalid physician certified plan of care.

Reviewer note: The plan of care received with the records response is signed by the physical therapist
only. There is no physician or non-physician practitioner signature certifying the plan. The treatment
notes were otherwise complete.

You may request a redetermination within 120 days of receiving this notice. Receipt is presumed to be
5 days after the notice date.`,
    },
    {
      id: 'referral', kind: 'referral', title: 'Referral from Quarry Road Family Medicine', date: '2026-03-04',
      text: `QUARRY ROAD FAMILY MEDICINE
Imogen Sayre, MD      Phone 555-0117      Fax 555-0118

REFERRAL / ORDER                                       Date: 03/04/2026
Patient: Harold Vantongeren        DOB: 09/08/1944
To: Tern Hollow Physical Therapy
Dx: R26.81 unsteadiness on feet; M62.81 muscle weakness; s/p L3-L4 laminectomy 01/2026
Order: Physical therapy evaluate and treat, 2x/week, gait and balance, LE strengthening
Precautions: no lifting over 10 lb until cleared by neurosurgery. On apixaban - fall risk.

Electronically signed: Imogen Sayre, MD   03/04/2026 14:22`,
    },
    {
      id: 'plan', kind: 'plan_of_care', title: 'Evaluation and plan of care', date: '2026-03-10',
      text: `INITIAL EVALUATION AND PLAN OF CARE   Harold Vantongeren   DOB 09/08/1944 (81 y)   MRN 20339
Evaluation completed 03/10/2026        Referring: Imogen Sayre, MD
Dx: R26.81, M62.81; s/p L3-L4 laminectomy 01/14/2026
Hx: Two near-falls since surgery. Lives with daughter, 3 entry steps. AFib on apixaban, HTN, hearing aids.
Gait speed 0.52 m/s with SPC. TUG 21.6 sec. 30-sec chair stand 4. Hip ext 3+/5, ankle DF 4-/5 bilat.

PLAN OF CARE
Type/amount/frequency/duration: PT 1 session/day, 2x/week x 10 weeks. 97110, 97112, 97116, 97530
Long-term goals: gait speed 0.9 m/s with SPC; TUG under 13.5 sec; 10 chair stands; entry steps with rail, no
assist.
Dana Okafor, PT, DPT   03/10/2026

Physician certification: I certify the need for these services furnished under this plan.
Signature: ______________________     Date: ____________`,
    },
    {
      id: 'fax-log', kind: 'submission_report', title: 'Fax transmission log', date: '2026-04-02',
      text: `OUTBOUND FAX LOG - MRN 20339                              Printed 04/02/2026

DATE/TIME          TO                                    DOC                  PAGES   RESULT
03/11/2026 09:05   555-0181                              Plan of care 03/10   3       FAILED - no answer
03/12/2026 10:31   555-0118 Quarry Rd Family Med, Sayre  Plan of care 03/10   3       OK - received, 3 of 3
03/26/2026 15:47   555-0118 Quarry Rd Family Med, Sayre  Signature reminder   4       OK - received, 4 of 4

Entry by D. Okafor, PT 03/12/2026: plan of care for Mr. Vantongeren sent to Dr. Sayre's office, confirmation
page filed. Entry by front desk 04/02/2026: signed copy still not back, office says it is "in the pile."`,
    },
    {
      id: 'note-0317', kind: 'daily_note', title: 'Daily note 03/17/2026', date: '2026-03-17',
      text: `DAILY NOTE   Harold Vantongeren   MRN 20339   03/17/2026   Visit 2
S: No falls. Back sore 2/10. Daughter present.
O: 97110 25 min: sit-to-stand from 20 in, hip ext, ankle DF w/ band
   97116 15 min: gait w/ SPC 300 ft x 3, cues for step length and heel strike, CGA on turns
   Total timed 40 min    Total treatment time 40 min
A: Step length asymmetry improves with cueing, not retained by last lap.
P: Add balance.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'note-0319', kind: 'daily_note', title: 'Daily note 03/19/2026', date: '2026-03-19',
      text: `DAILY NOTE   Harold Vantongeren   MRN 20339   03/19/2026   Visit 3
S: Tired, slept poorly. New hearing aid batteries. No falls.
O: 97110 15 min: sit-to-stand 3x6, step-ups 4 in
   97112 12 min: tandem stance, foam, head turns, CGA
   97116 14 min: obstacle course, entry-step simulation with rail
   Total timed 41 min    Total treatment time 41 min
A: LOB x 2 with head turns, recovered with CGA.
P: Continue 2x/wk.
Dana Okafor, PT, DPT`,
    },
    {
      id: 'policy', kind: 'payer_policy', title: 'Medicare rules: plan of care certification', date: '2026-01-01',
      text: `MEDICARE REFERENCE SHEET - CERTIFYING A THERAPY PLAN OF CARE (paraphrased; source after each item)

1. Outpatient therapy must be furnished under a written plan that states the type, amount, frequency and
   duration of services, the diagnosis and the goals. [42 CFR 410.61]

2. The initial certification is due as soon as possible after the plan is set up. When a therapist writes
   the plan, a physician, NP, CNS or PA who knows the case signs it, except as in item 3.
   [42 CFR 424.24(c)(2)-(3)]

3. Exception, in effect since January 1, 2025: the signature is not needed on the initial certification
   when BOTH are in the patient's record:
      (a) a written order or referral from the patient's physician, NP, PA or CNS; and
      (b) documented evidence that the therapist delivered the plan of treatment to that practitioner
          within 30 days of completing the initial evaluation.
   CMS has said the order or referral should be signed and dated. [42 CFR 424.24(c)(5); CY 2025 Physician
   Fee Schedule final rule]

4. If there is no order or referral on file, the signature is still required. [42 CFR 424.24(c)(5)]

5. The exception does not apply to recertification, which is due at least every 90 days and must be signed.
   [42 CFR 424.24(c)(4)]

6. A redetermination request is due 120 days after the notice is received; receipt is presumed 5 days after
   the notice date. [42 CFR 405.942(a)]`,
    },
  ],
};
