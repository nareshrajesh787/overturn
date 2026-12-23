import type { Doc } from '../core/types.ts';

/** Excerpts used by more than one case. The payers are fictional. Medicare text is a paraphrase of the cited public rules. */

export const TESSERA_SAME_DAY: Doc = {
  id: 'policy',
  kind: 'payer_policy',
  title: 'Tessera payment policy: same-day therapy codes',
  date: '2026-01-01',
  text: `TESSERA HEALTH ALLIANCE - PROVIDER PAYMENT POLICY PP-114
Same-Day Physical Medicine Services          Effective 01/01/2026

1. Scope
Outpatient physical and occupational therapy, professional claims, all commercial products.

2. Tessera same-day edits
Tessera maintains its own therapy edits. The table below is a Tessera table. It is not the CMS National
Correct Coding Initiative (NCCI) table, and guidance written for Medicare claims does not apply to it.

   Payable code    Bundled code    Modifier allowed
   97530           97140           Yes
   97150           97530           Yes
   97140           97124           No

When both codes in a pair are billed for one date, the bundled code is denied (CO-97, remark N20)
unless a modifier is reported on the bundled code.

3. When the modifier may be used
Modifier 59, or the more specific XS (separate structure), may be reported on 97140 only when the
treatment note shows BOTH of the following:
   a) manual therapy was performed on a different body region from the therapeutic activities; and
   b) the two services were performed in separate, non-overlapping blocks of time, with the minutes
      of each recorded.
XE is reserved for a separate encounter on the same day.
Hands-on work given during a functional activity, or to the same region in the same time block, is part
of 97530. Different wording in the two code descriptions is not a reason to use a modifier.

4. How to fix a denied line
If the record meets section 3, send a corrected claim (frequency code 7) with the modifier on the
bundled line within 180 days of the remittance date. A corrected claim is required; a letter of appeal
will be returned. Do not send records unless asked. Tessera audits modifier use after payment.

5. Reporting a modifier the record does not support
is a false statement on a claim and may be referred to the Special Investigations Unit. Amounts denied
under this policy are provider liability and may not be billed to the member.

General reading on these modifiers: CMS MLN1783722, Proper Use of Modifiers 59, XE, XP, XS and XU.`,
};

export const CALDER_AUTHORIZATION: Doc = {
  id: 'policy',
  kind: 'payer_policy',
  title: 'Calder Valley provider manual: therapy authorization',
  date: '2026-01-01',
  text: `CALDER VALLEY HEALTH PLAN - PROVIDER MANUAL 2026
Chapter 9: Prior Authorization for Outpatient Therapy

9.1 Requirement
The initial evaluation does not need authorization. Every later visit does. An authorization covers a
visit only if all of these are true:
   - the date of service is on or between the approved start and end dates;
   - the visit is within the approved number of visits;
   - the CPT codes billed are listed on the approval.
Unused visits expire with the authorization. They do not extend the end date.

9.2 Reporting the number
Report the authorization number in loop 2300 REF*G1 (box 23 on paper).

9.3 Authorization was in place but the number was left off the claim
Do not resubmit or send a corrected claim. It will deny as a duplicate while the first claim is on file.
Send an administrative appeal within 90 days of the denial with
   (1) a copy of the approval letter, and
   (2) the treatment note or visit log showing the date of service and the visit count.
If the approval covered the visit, the claim is reprocessed at the contracted rate.

9.4 Authorization requested after the service
Calder Valley does not approve authorizations retroactively. The only exceptions are:
   (a) emergency services, with notice within 2 business days;
   (b) the member's coverage was added retroactively, so the plan could not have been asked in advance;
   (c) a documented outage of the Calder Valley portal and phone line on the date of service.
Provider oversight, staffing changes, and a pending or later authorization are not exceptions. Extension
requests must be received before the current authorization ends.

9.5 Member protection
Services denied for lack of authorization are provider liability. The member may not be billed.

9.6 Appeal time limit
90 calendar days from the date of the denial.`,
};

export const BRINDLE_TIMED_CODES: Doc = {
  id: 'policy',
  kind: 'payer_policy',
  title: 'Brindle billing guide: timed therapy codes and records',
  date: '2026-01-01',
  text: `BRINDLE STATE EMPLOYEES PLAN - THERAPY BILLING GUIDE (2026 EDITION)

T-1  Counting units
Brindle follows the Medicare method for 15-minute codes (Medicare Claims Processing Manual, Pub. 100-04,
chapter 5, section 20.2). The total timed minutes for the day set the most units that can be billed:
      8 to 22 minutes    1 unit
     23 to 37 minutes    2 units
     38 to 52 minutes    3 units
     53 to 67 minutes    4 units
     68 to 82 minutes    5 units
Give each code one unit for every full 15 minutes. Any unit still left under the day's total goes to the
code with the most minutes remaining.
Untimed (service-based) codes such as G0283 are billed as 1 unit. Their minutes count toward total
treatment time but never toward timed units.

T-2  What the treatment note must show
Following Medicare Benefit Policy Manual, Pub. 100-02, chapter 15, section 220.3(E):
   - date of treatment;
   - each intervention provided and billed;
   - total timed code treatment minutes AND total treatment time in minutes;
   - signature and credentials of the treating clinician.
Minutes for each separate code are encouraged but not required.

T-3  Records that are missing an element
The treating clinician may add a late entry. It must be labelled as a late entry, carry the current date,
be signed by the clinician who gave the treatment, and state what it is based on. Billing staff may not
supply or estimate clinical content. Appointment length, check-in and check-out times, the units billed,
and minutes from other visits are not accepted as treatment minutes.

T-4  Units denied as unsupported (CO-151)
Send a corrected claim (frequency code 7) with the units the note supports. Do not appeal unless the note
supports every unit originally billed. Lines denied under T-4 are repriced at the corrected units.

T-5  Time limit
Corrected claims, records and appeals: 120 calendar days from the remittance date.`,
};
