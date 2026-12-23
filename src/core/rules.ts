import type { CaseFile, Claim, ServiceLine } from './types.ts';

const day = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;

/** Days from the case's own date to its dispute deadline. 0 means today is the last day. */
export const daysLeft = (file: Pick<CaseFile, 'today' | 'disputeBy'>): number => day(file.disputeBy) - day(file.today);

/** Medicare's 8-minute rule: 8-22 minutes is 1 unit, 23-37 is 2, and so on. */
export const timedUnits = (minutes: number): number => (minutes < 8 ? 0 : Math.floor((minutes + 7) / 15));

export function claimTotals(claim: Claim): { billed: number; paid: number; denied: number } {
  const billed = claim.lines.length ? claim.lines.reduce((n, l) => n + l.billed, 0) : claim.charged ?? 0;
  const paid = claim.paidTotal ?? claim.lines.reduce((n, l) => n + l.paid, 0);
  // Contractual write-downs (CO-45) and the patient's own share (PR) were never the payer's to pay.
  const denied = [...claim.lines.flatMap((l) => l.adjustments), ...(claim.adjustments ?? [])].filter((a) => a.group !== 'PR' && a.carc !== '45').reduce((n, a) => n + a.amount, 0);
  return { billed, paid, denied };
}

export const money = (cents: number): string => `${cents < 0 ? '-' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const CPT: Record<string, { name: string; timed: boolean }> = {
  97110: { name: 'Therapeutic exercise', timed: true },
  97112: { name: 'Neuromuscular re-education', timed: true },
  97116: { name: 'Gait training', timed: true },
  97140: { name: 'Manual therapy', timed: true },
  97530: { name: 'Therapeutic activities', timed: true },
  97535: { name: 'Self-care and home management training', timed: true },
  97035: { name: 'Ultrasound', timed: true },
  97161: { name: 'Physical therapy evaluation, low complexity', timed: false },
  97162: { name: 'Physical therapy evaluation, moderate complexity', timed: false },
  97163: { name: 'Physical therapy evaluation, high complexity', timed: false },
  97164: { name: 'Physical therapy re-evaluation', timed: false },
  97010: { name: 'Hot or cold packs', timed: false },
  G0283: { name: 'Electrical stimulation, unattended', timed: false },
};

/** Plain-language meanings, paraphrased from the X12 code lists. */
export const CARC: Record<string, string> = {
  1: 'Applied to the patient\'s deductible',
  2: 'The patient\'s coinsurance',
  3: 'The patient\'s copay',
  4: 'The code does not fit the modifier, or a modifier is missing',
  16: 'Information is missing or the claim has a billing error',
  18: 'Exact duplicate of another claim or service',
  29: 'Filed after the time limit',
  45: 'Above the contracted rate',
  50: 'The payer says the service was not medically necessary',
  97: 'Counted as part of another service already paid',
  119: 'The benefit limit for this period was reached',
  151: 'The records do not support this many services',
  197: 'No authorization on record',
};

export const RARC: Record<string, string> = {
  M25: 'The information does not support this level of service',
  M62: 'The authorization number is missing or invalid',
  M127: 'The medical record for this service is missing',
  MA01: 'You may appeal this decision',
  MA130: 'The claim could not be processed and cannot be appealed; send a new claim',
  N20: 'Not payable together with another service on the same date',
  N54: 'The claim does not match what was authorized',
  N115: 'Decided under a local coverage determination',
  N237: 'The medical record is incomplete',
  N238: 'The physician-certified plan of care is incomplete',
  N362: 'More units than the payer allows',
  N393: 'Progress notes are missing',
  N394: 'Progress notes are incomplete',
  N519: 'These modifiers cannot be used together',
  N706: 'Documentation is missing',
  N822: 'A procedure modifier is missing',
};

export function denialText(line: Pick<ServiceLine, 'adjustments'>): string {
  const reasons = line.adjustments.filter((a) => a.carc !== '45' && a.group !== 'PR').map((a) => CARC[a.carc] ?? `Reason code ${a.group}-${a.carc}`);
  return [...new Set(reasons)].join('; ') || 'Not denied';
}
