import type { CaseFile } from '../../core/types.ts';
import { CLINIC, NORWICK, deniedLine } from '../clinic.ts';

export const filedOnTime: CaseFile = {
  id: 'filed-on-time',
  title: 'April evaluation visit denied as past the filing limit',
  claim: {
    id: 'TH-26-0427',
    patient: { name: 'Beatriz Calloway', dob: '1972-06-19', memberId: 'NMH40955310' },
    payer: NORWICK,
    provider: CLINIC.name,
    submittedOn: '2026-07-14',
    lines: [
      deniedLine(1, '2026-04-21', '97161', 1, 'CO-29'),
      deniedLine(2, '2026-04-21', '97110', 1, 'CO-29'),
      deniedLine(3, '2026-04-21', '97140', 1, 'CO-29'),
    ],
  },
  deniedOn: '2026-08-21',
  disputeBy: '2027-02-17',
  today: '2026-09-08',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Norwick Mutual denial letter', date: '2026-08-21',
      text: `NORWICK MUTUAL HEALTH
Claims Operations                                                  08/21/2026

Tern Hollow Physical Therapy
Re: Beatriz Calloway    Member ID NMH40955310     Claim TH-26-0427
Date of service: 04/21/2026                       Amount billed: $265.00

CO-29: The time limit for filing has expired.

Our records show this claim was received on 08/06/2026, more than 90 days after the date of service.
The member may not be billed.

You may appeal within 180 days of the date of this letter. See Administrative Policy ADM-07 for the proof
of timely filing we accept.`,
    },
    {
      id: 'report-0507', kind: 'submission_report', title: 'Clearinghouse report 05/07/2026', date: '2026-05-07',
      text: `CLEARINGHOUSE DAILY REPORT            Tern Hollow Physical Therapy            05/07/2026
Batch 260506-01     Sent 05/06/2026 17:20     File acknowledgment (999): ACCEPTED

PATIENT              CLAIM NO.     DOS          CHARGE     STATUS
Dunmore, A.          TH-26-0425    04/20/2026   182.00     Accepted by payer
Calloway, B.         TH-26-0427    04/21/2026   265.00     REJECTED AT CLEARINGHOUSE - A3:164
                                                           Subscriber ID not found. NOT FORWARDED TO PAYER.
Pruett, S.           TH-26-0431    04/21/2026   250.00     Accepted by payer

Rejected claims must be corrected and sent again. A rejected claim has not been filed.`,
    },
    {
      id: 'report-0715', kind: 'submission_report', title: 'Clearinghouse report 07/15/2026', date: '2026-07-15',
      text: `CLEARINGHOUSE DAILY REPORT            Tern Hollow Physical Therapy            07/15/2026
Batch 260714-03     Sent 07/14/2026 11:46     File acknowledgment (999): ACCEPTED

CLAIM ACKNOWLEDGMENT (277CA) RETURNED BY PAYER
PATIENT              CLAIM NO.     DOS          CHARGE     STATUS
Abernathy, L.        TH-26-0704    07/08/2026   186.00     A2:20 Accepted for processing 07/15/2026
                                                           Payer control no. NM261960040871
Calloway, B.         TH-26-0427    04/21/2026   265.00     A2:20 Accepted for processing 07/15/2026
                                                           Payer control no. NM261960040877
Vance-Reyes, T.      TH-26-0706    07/08/2026   124.00     A3:21 Rejected - missing referring NPI

End of report`,
    },
    {
      id: 'account', kind: 'billing_note', title: 'Account notes', date: '2026-08-27',
      text: `ACCOUNT NOTES - Calloway
05/06  First claim out.
05/07  Rejected, ID has two digits swapped on intake form (4059 for 4095). Task to fix - sat in the queue.
07/14  Found it on the unbilled report. ID corrected from the card copy, resent.
08/05  Portal shows nothing. Rep suggested mailing a paper copy "just so we have it." Mailed copy marked DUPLICATE
       COPY - STATUS REQUEST.
08/27  Timely filing denial. Pt also has a $12 balance from 2024, statement sent. MQ`,
    },
    {
      id: 'note-0421', kind: 'evaluation', title: 'Evaluation 04/21/2026', date: '2026-04-21',
      text: `INITIAL EVALUATION   Beatriz Calloway   DOB 06/19/1972 (53 y)   MRN 20361   04/21/2026
Dx: M77.11 lateral epicondylitis R
Hx: 10 wk R elbow pain, dental hygienist, R hand dominant. No prior PT. PMH unremarkable.
Grip R 38 lb painful, L 61 lb. Cozen +. Mill's +. Elbow AROM full. PRTEE 52/100.
Low complexity evaluation, 97161, 25 min (untimed)
97110 12 min: wrist extensor isometrics, HEP instruction
97140 13 min: lateral elbow soft tissue mob, radial head mob gr III
Total timed 25 min    Total treatment time 50 min
Goals: grip R 58 lb pain-free, PRTEE under 15, full workday scaling.   Plan 1-2x/wk x 8 wk
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'policy', kind: 'payer_policy', title: 'Norwick administrative policy ADM-07', date: '2026-01-01',
      text: `NORWICK MUTUAL HEALTH - ADMINISTRATIVE POLICY ADM-07
Timely Filing                                    Effective 01/01/2026

1. Participating providers must file within 90 calendar days of the date of service. For this count the
   date of service is day 0. A claim is filed on the date Norwick first accepts it, on paper or
   electronically.

2. Proof of timely filing. We accept:
      - a payer-level claim acknowledgment (277CA) showing the claim was accepted by Norwick, with the date
        and the payer control number; or
      - a dated Norwick remittance or letter about the same claim.
   We do not accept: a billing system screen print, the date a claim was created or sent, a file-level
   acknowledgment (999), or a report showing the claim was rejected. A rejected claim is not filed.

3. If proof shows an earlier acceptance, the earlier date controls, even if a later copy was also logged.

4. Appeals: within 180 days of the denial.`,
    },
  ],
};
