import type { CaseFile } from '../../core/types.ts';
import { CLINIC, NORWICK, deniedLine } from '../clinic.ts';

export const trueDuplicate: CaseFile = {
  id: 'true-duplicate',
  title: 'June visit denied as a duplicate claim',
  claim: {
    id: 'TH-26-0688',
    patient: { name: 'Samuel Achterberg', dob: '1966-10-14', memberId: 'NMH41120067' },
    payer: NORWICK,
    provider: CLINIC.name,
    submittedOn: '2026-07-10',
    lines: [
      deniedLine(1, '2026-06-24', '97110', 2, 'OA-18'),
      deniedLine(2, '2026-06-24', '97140', 1, 'OA-18'),
    ],
  },
  deniedOn: '2026-07-27',
  disputeBy: '2027-01-23',
  today: '2026-08-12',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Norwick Mutual denial letter', date: '2026-07-27',
      text: `NORWICK MUTUAL HEALTH
Claims Operations                                                  07/27/2026

Tern Hollow Physical Therapy
Re: Samuel Achterberg   Member ID NMH41120067     Claim TH-26-0688
Date of service: 06/24/2026                       Amount billed: $182.00

OA-18: Exact duplicate claim/service.

A claim for the same member, date, provider and procedure codes is already on file under your account
number TH-26-0641. If these were two separate services, send the treatment records for both.
Appeals must be received within 180 days of the date of this letter.`,
    },
    {
      id: 'remit-0713', kind: 'billing_note', title: 'Norwick remittance 07/13/2026', date: '2026-07-13',
      text: `NORWICK MUTUAL HEALTH     REMITTANCE ADVICE     07/13/2026     EFT 5500318842     Total paid $411.35
Tern Hollow Physical Therapy                                                        Page 2 of 3

ACCOUNT      MEMBER                 DOS          CODE     UNITS   BILLED    ALLOWED   PAID
TH-26-0639   Hollis, R.             06/23/2026   97110    2       124.00     63.00    63.00
TH-26-0641   Achterberg, Samuel     06/24/2026   97110    2       124.00     63.00    63.00
TH-26-0641   Achterberg, Samuel     06/24/2026   97140    1        58.00     29.25    29.25
TH-26-0644   Osterman, P.           06/24/2026   97112    1        64.00     33.10    33.10

CO-45 contractual adjustments apply to all lines. No member responsibility on TH-26-0641.`,
    },
    {
      id: 'note-0624', kind: 'daily_note', title: 'Daily note 06/24/2026', date: '2026-06-24',
      text: `DAILY NOTE   Samuel Achterberg   DOB 10/14/1966   MRN 20396   06/24/2026   Visit 11   In 2:18  Out 2:59
S: Late, could not make the 9:00 and moved to this afternoon. Heel pain 2/10 first steps in the morning.
O: Dx M72.2 plantar fasciitis L. DF knee extended 9 deg (was 2).
   97110 27 min: loaded calf raise w/ towel roll, foot intrinsics, gastroc stretch
   97140 13 min: talocrural post glide, plantar fascia soft tissue
   Total timed 40 min    Total treatment time 40 min
A: Near goals.
P: 2 more visits then d/c.
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'schedule', kind: 'billing_note', title: 'Appointment history', date: '2026-08-10',
      text: `APPOINTMENT HISTORY - Achterberg, Samuel - June 2026
06/17/2026   9:00 AM   Arrieta    Completed
06/19/2026   9:00 AM   Arrieta    Completed
06/24/2026   9:00 AM   Arrieta    Rescheduled by patient 06/24 8:12 AM
06/24/2026   2:15 PM   Arrieta    Completed
06/26/2026   9:00 AM   Arrieta    No-show, $25 fee waived`,
    },
    {
      id: 'account', kind: 'billing_note', title: 'Account notes', date: '2026-08-10',
      text: `ACCOUNT NOTES - Achterberg
06/26  Billed 06/24 as TH-26-0641.
07/10  Unbilled-visits report listed 06/24 again (9:00 slot never closed out). Billed as TH-26-0688.
07/15  Payment from 07/13 EFT landed in unapplied cash, not posted to the patient. Aging still shows 06/24 open.
08/10  Denial on 0688. Aging shows two open balances of $182.00 for 06/24. Second one is past 30 days, please
       appeal before it gets old. - T.`,
    },
    {
      id: 'policy', kind: 'payer_policy', title: 'Norwick administrative policy ADM-11', date: '2026-01-01',
      text: `NORWICK MUTUAL HEALTH - ADMINISTRATIVE POLICY ADM-11
Duplicate Claims                                 Effective 01/01/2026

1. A claim is an exact duplicate when member, provider, date of service, codes, modifiers and units match a
   claim already processed.
2. If the first claim was paid, nothing more is owed on the duplicate. Adjust it off. Do not appeal and do not
   send a corrected claim.
3. Two treatment sessions on one day are payable only when the record holds a separate treatment note, with
   its own times, for each session.
4. Knowingly billing twice for one service is a false claim and may lead to recovery of payments.`,
    },
  ],
};
