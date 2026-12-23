import type { CaseFile } from '../../core/types.ts';
import { CLINIC_B, line } from './clinic.ts';

export const h4: CaseFile = {
  id: 'h4',
  title: 'February visits denied for other insurance',
  claim: {
    id: 'SB-38815',
    patient: { name: 'Dmitri Pallister', dob: '1983-12-12', memberId: 'HCH-2-551-803' },
    payer: 'Hartwell Cooperative Health',
    provider: CLINIC_B,
    submittedOn: '2026-02-16',
    lines: [
      line(1, '2026-02-10', '97110', 2, 'CO-22'),
      line(2, '2026-02-10', '97140', 1, 'CO-22'),
      line(3, '2026-02-12', '97110', 2, 'CO-22'),
      line(4, '2026-02-12', '97530', 1, 'CO-22'),
    ],
  },
  deniedOn: '2026-03-04',
  disputeBy: '2026-06-02',
  today: '2026-08-05',
  docs: [
    {
      id: 'notice', kind: 'denial_letter', title: 'Hartwell notice, March', date: '2026-03-04',
      text: `Hartwell Cooperative Health
Notice of payment decision                                               03/04/2026
Saltmarsh Bay Rehabilitation, claim SB-38815
Dmitri Pallister, HCH-2-551-803

02/10/2026   97110 x2   $110.00   CO-22
02/10/2026   97140 x1    $53.00   CO-22
02/12/2026   97110 x2   $110.00   CO-22
02/12/2026   97530 x1    $65.00   CO-22

CO-22: This care may be covered by another payer per coordination of benefits. Our file shows coverage through
the member's spouse with Tidewater Benefit Trust as primary.

You have 90 days from the date of this notice to ask us to review it. See Participating Provider Terms, part 8.`,
    },
    {
      id: 'reprint', kind: 'billing_note', title: 'Hartwell notice, July copy', date: '2026-07-20',
      text: `Hartwell Cooperative Health                                    COPY PRINTED 07/20/2026
Saltmarsh Bay Rehabilitation, claim SB-38815
Dmitri Pallister, HCH-2-551-803

This is a copy sent at your request. Total denied $338.00, CO-22.
Original decision date 03/04/2026. Printing a copy does not change any date or time limit.`,
    },
    {
      id: 'coverage', kind: 'billing_note', title: 'Coverage letter from patient', date: '2026-04-02',
      text: `TIDEWATER BENEFIT TRUST                                                          01/08/2026
To: Dmitri Pallister and Corin Pallister
Your medical coverage under this plan ended on 12/31/2025 because employment ended. You were covered from
03/01/2022 to 12/31/2025. Keep this letter. Other insurers may ask for it.

[Scanned at front desk 04/02/2026. Handwritten: "I sent this to Hartwell too - D."]`,
    },
    {
      id: 'visit-0210', kind: 'daily_note', title: 'Visit note 02/10/2026', date: '2026-02-10',
      text: `02/10/2026. Dmitri Pallister, DOB 12/12/1983 (42 y), chart 7760. Visit 3, right tennis elbow, M77.11.
Says the new grip on the hammer helps. Grip 71 lb with 3/10 pain, up from 58 lb.
97110 Eccentric wrist extension, forearm and shoulder strengthening, 26 min
97140 Radial head mobilization, extensor soft tissue, 14 min
Total timed 40 min. Total treatment time 40 min. Doing well, continue.          Rowan Achebe, PT, DPT`,
    },
    {
      id: 'visit-0212', kind: 'daily_note', title: 'Visit note 02/12/2026', date: '2026-02-12',
      text: `02/12/2026. Dmitri Pallister, chart 7760. Visit 4.
Framed a wall yesterday, 4/10 last night, 1/10 now.
97110 Eccentrics progressed to 5 lb, scapular rows, putty, 24 min
97530 Simulated hammering and lifting a 40 lb sheet to shoulder height, 15 min
Total timed 39 min. Total treatment time 39 min. Continue weekly.                Rowan Achebe, PT, DPT`,
    },
    {
      id: 'log', kind: 'billing_note', title: 'Office log', date: '2026-07-29',
      text: `Office log, chart 7760
03/09  Denied for other insurance. Called patient, he says that plan ended. Asked for the letter.
04/02  Letter scanned. LT to send it in with a review request.
04/10  LT's last day. Her work list was not reassigned.
07/20  Found this on the aging report. Asked Hartwell for a copy of the notice.
07/29  Portal shows Hartwell primary since 05/01, he updated them himself. Visits from May on paid fine. Phone rep
       (ref 55-1180) thought providers get 180 days "for most things" but could not see our contract.
       Balance $338.00. This one looks like an easy win.`,
    },
    {
      id: 'terms', kind: 'payer_policy', title: 'Hartwell provider terms, part 8', date: '2026-01-01',
      text: `Hartwell Cooperative Health. Participating Provider Terms 2026. Part 8, Reviews and time limits.

8.1  A request to review a payment decision must reach us within 90 days of the date on the original notice. This
     covers every reason for denial, including coordination of benefits. A later copy does not restart the time.
8.2  A late request is returned without review, whatever its merits. We extend the time only if a declared disaster
     closed the provider's office, or if we sent the notice to the wrong address. Staff turnover and workload are
     not grounds. Statements by phone representatives do not change these terms.
8.3  A member's update to coordination of benefits applies to claims received after the update. It does not reopen
     decided claims.
8.4  First claims and corrected claims must reach us within 120 days of the date of service.
8.5  Amounts denied because a provider missed a time limit may not be billed to the member.`,
    },
  ],
};
