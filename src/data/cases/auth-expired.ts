import type { CaseFile } from '../../core/types.ts';
import { CALDER, CLINIC, deniedLine } from '../clinic.ts';
import { CALDER_AUTHORIZATION } from '../policies.ts';

export const authExpired: CaseFile = {
  id: 'auth-expired',
  title: 'August visit denied for missing authorization, low back patient',
  claim: {
    id: 'TH-26-0829',
    patient: { name: 'Marcus Oyelaran', dob: '1979-03-30', memberId: 'CVH-3417-0086' },
    payer: CALDER,
    provider: CLINIC.name,
    submittedOn: '2026-08-14',
    lines: [
      deniedLine(1, '2026-08-11', '97110', 2, 'CO-197', ['N54']),
      deniedLine(2, '2026-08-11', '97140', 1, 'CO-197', ['N54']),
    ],
  },
  deniedOn: '2026-08-31',
  disputeBy: '2026-11-29',
  today: '2026-09-22',
  docs: [
    {
      id: 'denial', kind: 'denial_letter', title: 'Calder Valley denial notice', date: '2026-08-31',
      text: `CALDER VALLEY HEALTH PLAN
NOTICE OF CLAIM DENIAL                                          Date: 08/31/2026
Provider: Tern Hollow Physical Therapy
Member: Marcus Oyelaran           ID: CVH-3417-0086        Claim: TH-26-0829
Date of service: 08/11/2026       Billed: $182.00          Paid: $0.00

97110 x2, 97140 x1                CO-197, remark N54

CO-197  Precertification/authorization/notification/pre-treatment absent.
N54     Claim information is inconsistent with pre-certified/authorized services.

The authorization number on the claim is CV-7698255-PT. The member is not responsible for this amount.
Appeals must be received within 90 days of this notice. See Provider Manual chapter 9.`,
    },
    {
      id: 'auth-june', kind: 'authorization', title: 'Authorization letter, June', date: '2026-05-28',
      text: `CALDER VALLEY HEALTH PLAN - UTILIZATION MANAGEMENT                 05/28/2026
Member: Marcus Oyelaran        ID: CVH-3417-0086
Requesting provider: Tern Hollow Physical Therapy

APPROVED    Authorization no. CV-7698255-PT
Service: outpatient physical therapy
CPT: 97110, 97112, 97140, 97530
Visits approved: 10     Valid 06/01/2026 through 07/31/2026
Diagnosis: M54.16

Requests for more time or visits must be received before 07/31/2026 with a current progress report.
Authorization is not a guarantee of payment.`,
    },
    {
      id: 'auth-august', kind: 'authorization', title: 'Authorization letter, August', date: '2026-08-14',
      text: `CALDER VALLEY HEALTH PLAN - UTILIZATION MANAGEMENT                 08/14/2026
Member: Marcus Oyelaran        ID: CVH-3417-0086
Requesting provider: Tern Hollow Physical Therapy
Request received: 08/13/2026

APPROVED    Authorization no. CV-7761904-PT
Service: outpatient physical therapy
CPT: 97110, 97112, 97140, 97530
Visits approved: 6      Valid 08/17/2026 through 10/16/2026
Diagnosis: M54.16

The start date requested (08/11/2026) was not approved. See Provider Manual chapter 9.
Authorization is not a guarantee of payment.`,
    },
    {
      id: 'note-0811', kind: 'daily_note', title: 'Daily note 08/11/2026', date: '2026-08-11',
      text: `DAILY NOTE   Marcus Oyelaran   DOB 03/30/1979   MRN 20402   08/11/2026
Authorization visit 9 of 10        Dx M54.16 lumbar radiculopathy L5 R
S: Back from two weeks away (family reunion, long drive). Leg symptoms to the knee only, 3/10, was to the
   ankle in June. Scheduled follow-up, no new injury. Forgot HEP bands at the hotel.
O: SLR R 62 deg. Repeated extension centralizes. Great toe ext 4+/5.
   97110 24 min: prone press-ups, bird dog, side plank, hip hinge drill
   97140 14 min: L4-5 PA mobs gr III, R piriformis release
   Total timed 38 min    Total treatment time 38 min
A: Good carry-over despite break. Expect discharge in 4-6 visits.
P: 1x/wk.
Luis Arrieta, PT, OCS`,
    },
    {
      id: 'account', kind: 'billing_note', title: 'Account notes', date: '2026-09-04',
      text: `ACCOUNT NOTES - Oyelaran
06/01  Eligibility: active since 01/01/2024, same employer group, no changes.
07/27  Reminder task "request more visits - auth ends Friday" assigned to front desk. Not completed (B.K. on leave).
08/11  Checked in, copay $25. Scheduler shows 9 of 10 visits used.
08/13  Noticed the end date had passed. Sent extension request on the portal, asked for start date 08/11.
08/14  Approved from 08/17 only.
08/14  Claim sent with the June number.
09/04  Denial posted. Called Calder, ref 88120431: rep says portal and phones were up on 08/11, no outage
       logged. Rep said "you can always appeal." Visits from 08/18 on are paying normally. MQ`,
    },
    CALDER_AUTHORIZATION,
  ],
};
