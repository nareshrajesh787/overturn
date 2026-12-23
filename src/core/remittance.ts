import type { Adjustment, Claim, ServiceLine } from './types.ts';

export class RemittanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RemittanceError';
  }
}

const MAX_BYTES = 5_000_000;

const cents = (text: string | undefined): number => {
  const n = Number(text || 0);
  if (!Number.isFinite(n)) throw new RemittanceError(`"${text}" is not an amount.`);
  return Math.round(n * 100);
};
const isoDate = (ymd: string | undefined): string => (/^\d{8}$/.test(ymd ?? '') ? `${ymd!.slice(0, 4)}-${ymd!.slice(4, 6)}-${ymd!.slice(6)}` : '');

/** CAS holds one group code, then up to six (reason, amount, quantity) triplets. */
function adjustments(e: string[]): Adjustment[] {
  const out: Adjustment[] = [];
  for (let i = 2; i < e.length; i += 3) if (e[i]) out.push({ group: e[1] ?? '', carc: e[i]!, amount: cents(e[i + 1]) });
  return out;
}

/** Reads the claims out of an X12 835 electronic remittance advice. Separators are taken from the ISA header, as the standard says. */
export function parseRemittance(input: string): Claim[] {
  if (input.length > MAX_BYTES) throw new RemittanceError('This file is too large to be a normal remittance.');
  const text = input.replace(/^\uFEFF/, '').trimStart();
  if (!text.startsWith('ISA') || text.length < 106) throw new RemittanceError('This is not an 835 file: it should start with an ISA header.');
  const element = text[3]!;
  const component = text[104]!;
  const terminator = text[105]!;
  const segments = text.split(terminator).map((s) => s.trim()).filter(Boolean).map((s) => s.split(element));
  const type = segments.find((s) => s[0] === 'ST')?.[1];
  if (type !== '835') throw new RemittanceError(type ? `This is an X12 ${type} file. Overturn reads the 835 remittance.` : 'This file has no transaction in it.');

  const claims: Claim[] = [];
  let payer = '';
  let provider = '';
  let claim: Claim | null = null;
  let line: ServiceLine | null = null;
  let claimDate = '';

  const endClaim = () => {
    if (claim) for (const l of claim.lines) l.date ||= claimDate;
    claim = null;
    line = null;
    claimDate = '';
  };

  for (const e of segments) {
    switch (e[0]) {
      case 'ST': endClaim(); payer = ''; provider = ''; break;
      case 'N1':
        if (e[1] === 'PR') payer = e[2] ?? '';
        if (e[1] === 'PE') provider = e[2] ?? '';
        break;
      case 'CLP':
        endClaim();
        claim = { id: e[1] ?? '', patient: { name: '', dob: '', memberId: '' }, payer, provider, submittedOn: '', lines: [] };
        claims.push(claim);
        break;
      case 'NM1':
        if (claim && e[1] === 'QC') claim.patient = { name: [e[4], e[3]].filter(Boolean).join(' '), dob: '', memberId: e[9] ?? '' };
        break;
      case 'SVC': {
        if (!claim) throw new RemittanceError('A service line appears before any claim.');
        const [, cpt = '', ...modifiers] = (e[1] ?? '').split(component);
        line = {
          line: claim.lines.length + 1, date: '', cpt, modifiers: modifiers.slice(0, 4).filter(Boolean),
          // SVC07 carries the units originally billed when the payer changed or denied them.
          units: Number(e[7] || e[5] || 1), billed: cents(e[2]), paid: cents(e[3]), adjustments: [], remarks: [],
        };
        claim.lines.push(line);
        break;
      }
      case 'CAS':
        if (line) line.adjustments.push(...adjustments(e));
        else if (claim) claim.adjustments = [...(claim.adjustments ?? []), ...adjustments(e)];
        break;
      case 'DTM':
        if (line && (e[1] === '472' || e[1] === '150')) line.date = isoDate(e[2]);
        else if (claim && e[1] === '232') claimDate = isoDate(e[2]);
        break;
      // MOA03 to MOA07 carry remark codes for the whole claim.
      case 'MOA': if (claim) claim.remarks = [...(claim.remarks ?? []), ...e.slice(3, 8).filter(Boolean)]; break;
      case 'LQ': if (line && e[1] === 'HE' && e[2]) line.remarks.push(e[2]); break;
      case 'SE': endClaim(); break;
    }
  }
  endClaim();
  if (claims.length === 0) throw new RemittanceError('This remittance has no claims in it.');
  return claims;
}
