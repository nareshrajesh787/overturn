import type { CheckResult, PayerDecision, Run } from '../../src/core/types.ts';
import { CASES } from '../../src/data/index.ts';
import { answerFor } from '../../src/payer/index.ts';

/* Only these fields of each recorded run are bundled; transcripts stay out of the page. The query keeps them apart from the
   clinic app's full copies, which would otherwise come along in a shared chunk. */
const strategies = import.meta.glob<string>('../../runs/*.json', { query: '?summary.json', eager: true, import: 'strategy' });
const caseIds = import.meta.glob<string>('../../runs/*.json', { query: '?summary.json', eager: true, import: 'caseId' });
const correct = import.meta.glob<boolean>('../../runs/*.json', { query: '?summary.json', eager: true, import: 'correctPath' });
const checks = import.meta.glob<CheckResult | null>('../../runs/*.json', { query: '?summary.json', eager: true, import: 'check' });
const payers = import.meta.glob<PayerDecision>('../../runs/*.json', { query: '?summary.json', eager: true, import: 'payer' });
const usages = import.meta.glob<Run['usage']>('../../runs/*.json', { query: '?summary.json', eager: true, import: 'usage' });

const dollars = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;

/** "claude-haiku-5-5" reads as "Claude Haiku 5.5"; anything unfamiliar is shown as recorded. */
function modelName(strategy: string, model: string): string {
  if (strategy === 'baseline') return 'Form letter, no AI';
  const m = /^(claude|gemini)-(.+?)(?:-\d{8})?$/.exec(model);
  if (!m) return model || strategy;
  const words = `${m[1]} ${m[2]!.replace(/(\d)-(\d)/g, '$1.$2').replaceAll('-', ' ')}`;
  return words.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

interface Row { name: string; ai: boolean; runs: number; cases: Set<string>; right: number; checked: number; recovered: number; cost: number; ms: number }

function summarise(): Row[] {
  const rows = new Map<string, Row>();
  for (const [file, strategy] of Object.entries(strategies)) {
    const usage = usages[file];
    const payer = payers[file];
    const caseId = caseIds[file];
    if (!strategy || !usage || !payer || !caseId) continue;
    const row = rows.get(strategy) ?? { name: modelName(strategy, usage.model), ai: strategy !== 'baseline', runs: 0, cases: new Set<string>(), right: 0, checked: 0, recovered: 0, cost: 0, ms: 0 };
    row.runs += 1;
    row.cases.add(caseId);
    row.right += correct[file] ? 1 : 0;
    row.checked += checks[file]?.ok ? 1 : 0;
    row.recovered += payer.recovered;
    row.cost += usage.costUsd;
    row.ms += usage.wallMs;
    rows.set(strategy, row);
  }
  // A model that has not worked every case is not comparable yet.
  return [...rows.values()].filter((r) => r.cases.size === CASES.length)
    .sort((a, b) => Number(b.ai) - Number(a.ai) || b.right / b.runs - a.right / a.runs || a.cost / a.runs - b.cost / b.runs);
}

export function showResults(section: HTMLElement): void {
  const body = section.querySelector('tbody');
  const rows = summarise();
  if (!body || !rows.some((r) => r.ai)) return;
  const best = CASES.reduce((n, c) => n + answerFor(c.id).recoverable, 0);
  for (const r of rows) {
    const cost = r.cost / r.runs;
    const cells = [
      `${r.right} of ${r.runs}`,
      `${r.checked} of ${r.runs}`,
      `${dollars((r.recovered * CASES.length) / r.runs)} of ${dollars(best)}`,
      r.ai ? `$${cost.toFixed(cost < 0.1 ? 3 : 2)}` : 'none',
      r.ai ? `${Math.round(r.ms / r.runs / 1000)} s` : 'none',
    ];
    const tr = body.insertRow();
    tr.append(Object.assign(document.createElement('th'), { scope: 'row', textContent: r.name }));
    cells.forEach((text, i) => {
      const td = tr.insertCell();
      td.textContent = text;
      td.dataset.label = section.querySelectorAll('thead th')[i + 1]?.textContent ?? '';
    });
  }
  section.hidden = false;
}
