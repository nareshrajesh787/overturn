import type { CaseFile, ServiceLine } from '../core/types.ts';
import { CASES } from './cases.ts';
import { BRINDLE, CALDER, CLINIC, MEDICARE, NORWICK, TESSERA } from './clinic.ts';

/** Remittance details for each payer. All fictional except the Medicare name. `filing` is the X12 claim filing indicator. */
const PAYERS: Record<string, { id: string; filing: string; street: string; city: string; state: string; zip: string }> = {
  [MEDICARE]: { id: '99001', filing: 'MB', street: 'PO BOX 1100', city: 'MILLHAVEN', state: 'OH', zip: '43099' },
  [NORWICK]: { id: '99002', filing: 'CI', street: 'PO BOX 5150', city: 'NORWICK', state: 'OH', zip: '43098' },
  [TESSERA]: { id: '99003', filing: 'CI', street: 'PO BOX 7720', city: 'EASTMERE', state: 'OH', zip: '43097' },
  [CALDER]: { id: '99004', filing: 'HM', street: 'PO BOX 3380', city: 'CALDER', state: 'OH', zip: '43096' },
  [BRINDLE]: { id: '99005', filing: 'CI', street: 'PO BOX 2204', city: 'BRINDLE', state: 'OH', zip: '43095' },
};

const compact = (iso: string) => iso.replaceAll('-', '');
const amount = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(/0$/, ''));
const sum = (lines: ServiceLine[], pick: (l: ServiceLine) => number) => lines.reduce((n, l) => n + pick(l), 0);

/** SVC05 is the units paid. When a line is denied, SVC07 carries the units billed. */
function serviceLine(l: ServiceLine): string[] {
  const byGroup = new Map<string, string[]>();
  for (const a of l.adjustments) byGroup.set(a.group, [...(byGroup.get(a.group) ?? []), a.carc, amount(a.amount), '']);
  const cas = [...byGroup].map(([group, parts]) => ['CAS', group, ...parts].join('*').replace(/\*+$/, ''));
  return [
    `SVC*HC:${[l.cpt, ...l.modifiers].join(':')}*${amount(l.billed)}*${amount(l.paid)}**${l.paid > 0 ? l.units : `0**${l.units}`}`,
    `DTM*472*${compact(l.date)}`,
    ...cas,
    `REF*6R*${l.line}`,
    ...(l.paid > 0 ? [`AMT*B6*${amount(l.paid)}`] : []),
    ...l.remarks.map((r) => `LQ*HE*${r}`),
  ];
}

/** One payment (or zero-payment notice) from one payer on one date is one ST/SE transaction. */
function transaction(file: CaseFile, index: number): string[] {
  const { claim, deniedOn } = file;
  const payer = PAYERS[claim.payer];
  if (!payer) throw new Error(`No remittance details for ${claim.payer}`);
  const control = String(index + 1).padStart(4, '0');
  const billed = sum(claim.lines, (l) => l.billed);
  const paid = sum(claim.lines, (l) => l.paid);
  const [first = '', ...rest] = claim.patient.name.toUpperCase().split(' ');
  const payment = paid > 0
    ? `BPR*I*${amount(paid)}*C*CHK************${compact(deniedOn)}`
    : `BPR*H*0*C*NON************${compact(deniedOn)}`;
  const body = [
    `ST*835*${control}`,
    payment,
    `TRN*1*DEMO${compact(deniedOn)}${control}*19${payer.id}000`,
    `DTM*405*${compact(deniedOn)}`,
    `N1*PR*${claim.payer.toUpperCase()}*XV*${payer.id}`,
    `N3*${payer.street}`,
    `N4*${payer.city}*${payer.state}*${payer.zip}`,
    'PER*BL*PROVIDER SERVICES*TE*5555550100',
    `N1*PE*${CLINIC.name.toUpperCase()}*XX*${CLINIC.npi}`,
    `N3*${CLINIC.street.toUpperCase()}`,
    `N4*${CLINIC.city.toUpperCase()}*${CLINIC.state}*${CLINIC.zip}`,
    'LX*1',
    // Claim status 1 is processed as primary; 4 is denied.
    `CLP*${claim.id}*${paid > 0 ? 1 : 4}*${amount(billed)}*${amount(paid)}**${payer.filing}*DEMO${compact(claim.submittedOn)}${control}*11*1`,
    `NM1*QC*1*${rest.join(' ')}*${first}****MI*${claim.patient.memberId}`,
    `DTM*050*${compact(claim.submittedOn)}`,
    ...claim.lines.flatMap(serviceLine),
  ];
  return [...body, `SE*${body.length + 1}*${control}`];
}

function interchange(files: CaseFile[]): string {
  const id = (s: string) => s.padEnd(15);
  const segments = [
    `ISA*00*${' '.repeat(10)}*00*${' '.repeat(10)}*ZZ*${id('DEMOCLEARING')}*ZZ*${id('TERNHOLLOWPT')}*261109*0600*^*00501*000000835*0*T*:`,
    'GS*HP*DEMOCLEARING*TERNHOLLOWPT*20261109*0600*835*X*005010X221A1',
    ...files.flatMap(transaction),
    `GE*${files.length}*835`,
    'IEA*1*000000835',
  ];
  return segments.map((s) => `${s}~`).join('\n') + '\n';
}

/** A demo clearinghouse file: twelve X12 835 transactions, five payers, the same claims as the cases. */
export const SAMPLE_835: string = interchange(CASES);
