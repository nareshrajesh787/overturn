import type { Adjustment, Claim, ServiceLine } from './types.ts';

export class RemittanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RemittanceError';
  }
}

const MAX_CHARS = 5_000_000;
const ISA_LENGTH = 106;

/** Money and dates are read strictly: a remittance that cannot be read exactly is refused, never guessed at. */
function cents(text: string | undefined): number {
  if (!text) return 0;
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(text)) throw new RemittanceError(`"${text.slice(0, 40)}" is not an amount.`);
  return Math.round(Number(text) * 100);
}

function isoDate(ymd: string | undefined): string {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(ymd ?? '');
  const iso = m ? `${m[1]}-${m[2]}-${m[3]}` : '';
  const real = new Date(`${iso}T00:00:00Z`);
  if (!iso || Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== iso) throw new RemittanceError(`"${(ymd ?? '').slice(0, 40)}" is not a date.`);
  return iso;
}

function count(text: string | undefined): number {
  if (!text) return 1;
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) throw new RemittanceError(`"${text.slice(0, 40)}" is not a number of units.`);
  return Number(text);
}

/** CAS holds one group code, then up to six (reason, amount, quantity) triplets. */
function adjustments(e: string[]): Adjustment[] {
  if (e.length > 20) throw new RemittanceError('An adjustment (CAS) segment is longer than the format allows.');
  const out: Adjustment[] = [];
  for (let i = 2; i < e.length; i += 3) {
    if (!e[i]) continue;
    if (!e[i + 1]) throw new RemittanceError('An adjustment has a reason but no amount.');
    out.push({ group: e[1] ?? '', carc: e[i]!, amount: cents(e[i + 1]) });
  }
  return out;
}

interface Interchange { segments: string[][]; component: string; rest: string }

/** Separators are whatever the fixed-width ISA header says they are. */
function readInterchange(input: string): Interchange {
  if (!input.startsWith('ISA')) throw new RemittanceError('This is not an 835 file: it should start with an ISA header.');
  // Many systems wrap files at 80 columns, so line breaks are noise unless a line break is itself the segment terminator.
  const flat = input.replace(/[\r\n]+/g, '');
  const byLine = input.length >= ISA_LENGTH && /[\r\n]/.test(input[ISA_LENGTH - 1]!) && flat.slice(ISA_LENGTH - 1).startsWith('GS');
  const text = byLine ? input.replace(/\r\n?/g, '\n') : flat;
  if (text.length < ISA_LENGTH) throw new RemittanceError('This file ends inside its header.');
  const element = text[3]!;
  const terminator = text[ISA_LENGTH - 1]!;
  const all = text.split(terminator);
  const end = all.findIndex((s) => s.trim().startsWith(`IEA${element}`));
  if (end < 0) throw new RemittanceError('This file is cut off: it has no closing IEA segment.');
  return { segments: all.slice(0, end + 1).map((s) => s.trim()).filter(Boolean).map((s) => s.split(element)), component: text[ISA_LENGTH - 2]!, rest: all.slice(end + 1).join(terminator).trim() };
}

/** Reads the claims out of an X12 835 electronic remittance advice. Reversals of earlier payments are left out; their replacements are kept. */
export function parseRemittance(input: string): Claim[] {
  if (input.length > MAX_CHARS) throw new RemittanceError('This file is too large to be a normal remittance.');
  const claims: Claim[] = [];
  let rest = input.replace(/^\uFEFF/, '').trimStart();
  do {
    const interchange = readInterchange(rest);
    claims.push(...readClaims(interchange));
    rest = interchange.rest;
  } while (rest);
  if (claims.length === 0) throw new RemittanceError('This remittance has no claims in it.');
  return claims;
}

function readClaims({ segments, component }: Interchange): Claim[] {
  const claims: Claim[] = [];
  let open = false;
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
      case 'ST':
        if (e[1] !== '835') throw new RemittanceError(`This is an X12 ${e[1] ?? ''} file. Overturn reads the 835 remittance.`);
        if (open) throw new RemittanceError('A transaction in this file is cut off: it has no closing SE segment.');
        endClaim();
        open = true;
        payer = '';
        provider = '';
        break;
      case 'N1':
        if (e[1] === 'PR') payer = e[2] ?? '';
        if (e[1] === 'PE') provider = e[2] ?? '';
        break;
      case 'CLP':
        endClaim();
        claim = { id: e[1] ?? '', patient: { name: '', dob: '', memberId: '' }, payer, provider, submittedOn: '', lines: [], status: e[2] ?? '', charged: cents(e[3]), paidTotal: cents(e[4]) };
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
          units: count(e[7] || e[5]), billed: cents(e[2]), paid: cents(e[3]), adjustments: [], remarks: [],
        };
        claim.lines.push(line);
        break;
      }
      case 'CAS':
        if (line) line.adjustments = [...line.adjustments, ...adjustments(e)];
        else if (claim) claim.adjustments = [...(claim.adjustments ?? []), ...adjustments(e)];
        break;
      case 'DTM':
        if (line && (e[1] === '472' || e[1] === '150')) line.date = isoDate(e[2]);
        else if (claim && e[1] === '232') claimDate = isoDate(e[2]);
        break;
      // MOA03 to MOA07 carry remark codes for the whole claim.
      case 'MOA': if (claim) claim.remarks = [...(claim.remarks ?? []), ...e.slice(3, 8).filter(Boolean)]; break;
      case 'LQ': if (line && e[1] === 'HE' && e[2]) line.remarks.push(e[2]); break;
      case 'SE': endClaim(); open = false; break;
    }
  }
  if (open) throw new RemittanceError('A transaction in this file is cut off: it has no closing SE segment.');
  return claims.filter((c) => c.status !== '22');
}
