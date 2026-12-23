import type { CaseFile } from '../../core/types.ts';
import { CLINIC_B, line } from './clinic.ts';

export const h5: CaseFile = {
  id: 'h5',
  title: 'September visits denied for referral, runner with hip pain',
  claim: {
    id: 'SB-41388',
    patient: { name: 'Annika Roswell', dob: '1988-06-30', memberId: 'CPL31-440-9' },
    payer: 'Copperline HMO',
    provider: CLINIC_B,
    submittedOn: '2026-09-14',
    lines: [
      line(1, '2026-09-08', '97110', 2, 'CO-288'),
      line(2, '2026-09-08', '97140', 1, 'CO-288'),
      line(3, '2026-09-10', '97110', 1, 'CO-288'),
      line(4, '2026-09-10', '97112', 2, 'CO-288'),
    ],
  },
  deniedOn: '2026-09-30',
  disputeBy: '2026-12-29',
  today: '2026-10-14',
  docs: [
    {
      id: 'decision', kind: 'denial_letter', title: 'Copperline decision', date: '2026-09-30',
      text: `COPPERLINE HMO                    Decision on claim SB-41388                    09/30/2026
Member Annika Roswell, CPL31-440-9          Primary care: Ines Halloran, MD, Eastlight Family Practice

   09/08/2026    97110 x2   110.00      97140 x1    53.00      CO-288
   09/10/2026    97110 x1    55.00      97112 x2   118.00      CO-288
   Not paid: $336.00

CO-288 Referral absent. We have no primary care referral covering these visits.
You have 90 days from this decision to respond. Referral rules are in Provider Handbook chapter 3.`,
    },
    {
      id: 'ref-feb', kind: 'referral', title: 'Referral from Eastlight Family Practice', date: '2026-02-17',
      text: `EASTLIGHT FAMILY PRACTICE                                             02/17/2026
Copperline HMO referral no. R-118204
Patient: Annika Roswell    DOB 06/30/1988
Refer to: Saltmarsh Bay Rehabilitation, physical therapy
For: M25.531 pain in right wrist
Visits: up to 12           Good through: 08/17/2026
Ines Halloran, MD (signed electronically 02/17/2026)`,
    },
    {
      id: 'eval', kind: 'evaluation', title: 'Evaluation 09/01/2026', date: '2026-09-01',
      text: `S: Annika Roswell, DOB 06/30/1988 (38 y), chart 7815, seen 09/01/2026 for left hip pain that came on over
six weeks while training for a half marathon. Pain is in front of the hip, 6/10 at mile 3, and with long
sitting. She was here in the spring for her right wrist, which is better. She says Dr. Halloran saw her on
08/26 and "put in a referral for the hip, they said they'd send it over." Did not bring a copy.
O: L hip flexion 104 degrees with pinch, internal rotation 18 degrees against 31. FADIR positive. Hip abductors
4-/5. Single-leg squat drops into valgus. LEFS 58/80.
A: M25.552, pain in left hip, likely impingement with abductor weakness. Good candidate for therapy.
P: Twice a week for 8 weeks. Swap two runs a week for pool.
Sunniva Dale, PT, NCS`,
    },
    {
      id: 'note-0908', kind: 'daily_note', title: 'Visit note 09/08/2026', date: '2026-09-08',
      text: `S: Annika Roswell, chart 7815, 09/08/2026, visit 2. Pool twice, no pain. 3/10 after the car ride here.
O: 97110 side-lying abduction, bridge march, step-ups, 25 min
97140 left hip inferior and lateral glide with belt, 15 min
Total timed 40 min. Total treatment time 40 min. Internal rotation 24 degrees after.
A: Responds to mobilization.
P: Add balance work.
Sunniva Dale, PT, NCS`,
    },
    {
      id: 'note-0910', kind: 'daily_note', title: 'Visit note 09/10/2026', date: '2026-09-10',
      text: `S: Annika Roswell, chart 7815, 09/10/2026, visit 3. Sore from step-ups in a good way.
O: 97110 hip abductor and calf strengthening, 15 min
97112 single-leg balance with perturbation, squat with mirror cues for valgus, 26 min
Total timed 41 min. Total treatment time 41 min.
A: Valgus corrected with cues on 7 of 10.
P: Begin run-walk next week if pain stays under 2/10.
Sunniva Dale, PT, NCS`,
    },
    {
      id: 'log', kind: 'billing_note', title: 'Office log', date: '2026-10-09',
      text: `Office log, chart 7815
09/01  Checked in. Referral box ticked in scheduler, "on file".
09/14  Claim out. Evaluation 09/01 billed separately and paid, no referral needed for that.
10/06  Denied. The one on file is R-118204. Searched the scan folder, fax inbox and Copperline portal: nothing newer.
10/09  Called Eastlight, their records line only takes requests from the treating office in writing. Did not reach
       Dr. Halloran's nurse. Patient texted that she is happy to "sign whatever."`,
    },
    {
      id: 'handbook', kind: 'payer_policy', title: 'Copperline handbook chapter 3', date: '2026-01-01',
      text: `COPPERLINE HMO PROVIDER HANDBOOK 2026                                  Chapter 3: Referrals

3.1  Members may have one physical therapy evaluation without a referral. Treatment visits need a referral from the
     member's primary care clinician.
3.2  A referral covers a visit when it was issued on or before the visit, has not run out, and names the condition
     being treated. A referral for another body part does not count.
3.3  If a referral was issued but did not reach us, send a copy with its number and issue date within 90 days of
     our decision, and the claim will be processed.
3.4  What a patient says about a referral, a scheduler entry, or a mention in a therapy note is not a referral.
3.5  A primary care clinician may not issue a referral with an earlier date. If none was issued before the visit,
     the visit is not payable and may not be billed to the member.`,
    },
  ],
};
