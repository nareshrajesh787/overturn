import type { ServiceLine } from '../core/types.ts';

/** Everything here is fictional. The NPI is the published CMS example number, not a real provider's. */
export const CLINIC = {
  name: 'Tern Hollow Physical Therapy',
  npi: '1234567893',
  street: '418 Quarry Road Suite 2',
  city: 'Millhaven',
  state: 'OH',
  zip: '43099',
};

export const MEDICARE = 'Medicare Part B';
export const NORWICK = 'Norwick Mutual Health';
export const TESSERA = 'Tessera Health Alliance';
export const CALDER = 'Calder Valley Health Plan';
export const BRINDLE = 'Brindle State Employees Plan';

/** Clinic charge per unit, cents. */
const CHARGE: Record<string, number> = {
  '97110': 6200, '97112': 6400, '97116': 6000, '97140': 5800, '97161': 14500, '97530': 6800, G0283: 3200,
};

function charge(cpt: string, units: number): number {
  const each = CHARGE[cpt];
  if (each === undefined) throw new Error(`No charge for ${cpt}`);
  return each * units;
}

/** A line the payer denied in full. */
export function deniedLine(line: number, date: string, cpt: string, units: number, code: string, remarks: string[] = []): ServiceLine {
  const [group = '', carc = ''] = code.split('-');
  const billed = charge(cpt, units);
  return { line, date, cpt, modifiers: ['GP'], units, billed, paid: 0, adjustments: [{ group, carc, amount: billed }], remarks };
}

/** A line the payer paid at its contracted rate. */
export function paidLine(line: number, date: string, cpt: string, units: number, paid: number): ServiceLine {
  const billed = charge(cpt, units);
  return { line, date, cpt, modifiers: ['GP'], units, billed, paid, adjustments: [{ group: 'CO', carc: '45', amount: billed - paid }], remarks: [] };
}
