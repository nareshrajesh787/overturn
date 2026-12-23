import type { ServiceLine } from '../../core/types.ts';

/** A second fictional clinic, so held-out cases share nothing with the twelve. */
export const CLINIC_B = 'Saltmarsh Bay Rehabilitation';

const CHARGE: Record<string, number> = {
  '97012': 3500, '97110': 5500, '97112': 5900, '97116': 5400, '97140': 5300, '97162': 15800, '97530': 6500,
};

/** `paid` left out means denied with `code`; otherwise the difference is the contractual write-down. */
export function line(n: number, date: string, cpt: string, units: number, code: string, remarks: string[] = [], paid = 0): ServiceLine {
  const each = CHARGE[cpt];
  if (each === undefined) throw new Error(`No charge for ${cpt}`);
  const [group = '', carc = ''] = code.split('-');
  const billed = each * units;
  return { line: n, date, cpt, modifiers: ['GP'], units, billed, paid, adjustments: [{ group, carc, amount: billed - paid }], remarks };
}
