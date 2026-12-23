import { claimTotals, money } from '../../src/core/rules.ts';
import type { Path } from '../../src/core/types.ts';
import { CASES } from '../../src/data/index.ts';

const decisions = import.meta.glob<{ path: Path } | null>('../../runs/*__haiku__1.json', { query: '?wall.json', eager: true, import: 'decision' });

const STAMP: Record<Path, string> = { appeal: 'Appeal', corrected_claim: 'Fix and resend', need_info: 'Ask first', write_off: 'Write off' };

export function showWall(list: HTMLElement): void {
  for (const file of CASES) {
    const key = Object.keys(decisions).find((k) => k.endsWith(`/${file.id}__haiku__1.json`));
    const path = key ? decisions[key]?.path : undefined;
    const code = file.claim.lines.flatMap((l) => l.adjustments).find((a) => a.carc !== '45' && a.group !== 'PR');
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = `./clinic/#/case/${file.id}`;
    const add = (tag: string, className: string, text: string) => link.append(Object.assign(document.createElement(tag), { className, textContent: text }));
    add('span', 'who', file.claim.patient.name);
    add('span', 'what', file.title);
    add('span', 'sum', `${money(claimTotals(file.claim).denied)} denied${code ? `, ${code.group}-${code.carc}` : ''}`);
    if (path) { add('span', 'call', STAMP[path]); link.dataset.path = path; }
    li.append(link);
    list.append(li);
  }
}
