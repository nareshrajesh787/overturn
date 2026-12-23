import { checkDecision } from '../../src/core/index.ts';
import type { Citation, Decision } from '../../src/core/types.ts';
import { skilledNeed } from '../../src/data/cases/skilled-need.ts';

/* A real case and the real gate. Only the sentence, and whether it is cited, changes. */
const PROOF: Citation[] = [
  { docId: 'progress', quote: 'R knee flexion AROM 78 deg 112 deg' },
  { docId: 'progress', quote: 'Reporting period 06/23/2026 - 08/04/2026' },
];

export function decisionWith(sentence: string, cited: boolean): Decision {
  return {
    path: 'appeal',
    whyDenied: 'Norwick said the visits were not medically necessary.',
    reasoning: [{ text: 'The progress report shows gains in every measure.', citations: [{ docId: 'progress', quote: 'Gains in every measure since the start of care.' }] }],
    confidence: 'high',
    letter: {
      subject: 'Appeal of claim TH-26-0811',
      paragraphs: [
        { text: sentence, citations: cited ? PROOF : [] },
        { text: 'Continued skilled care was still needed.', citations: [{ docId: 'progress', quote: 'Continued skilled care is needed for end-range joint' }] },
      ],
      attachments: ['progress'],
    },
  };
}

export function startDemo(bench: HTMLElement): void {
  const box = bench.querySelector('textarea');
  const outcome = bench.querySelector<HTMLElement>('.outcome');
  if (!box || !outcome) return;
  const original = box.defaultValue;
  let cited = true;
  let wait = 0;

  const paint = () => {
    const result = checkDecision(skilledNeed, decisionWith(box.value, cited));
    bench.dataset.cited = String(cited);
    outcome.dataset.ok = String(result.ok);
    const title = document.createElement('strong');
    const problems = [...new Set(result.problems.map((p) => p.message))];
    const messages = result.ok ? ['Every number and date is in the cited text, and the quote is in the chart word for word.'] : problems.slice(0, 2);
    if (problems.length > 2) messages[1] += ` And ${problems.length - 2} more.`;
    title.textContent = result.ok ? 'Ready for a person to sign' : 'Stopped. This cannot be signed or sent.';
    outcome.replaceChildren(title, ...messages.map((m) => Object.assign(document.createElement('p'), { textContent: m })));
  };

  box.addEventListener('input', () => {
    clearTimeout(wait);
    wait = window.setTimeout(paint, 120);
  });

  const edits: Record<string, () => void> = {
    round: () => { box.value = original.replace('112', '115'); },
    date: () => { box.value = original.replace('August 4', 'August 14'); },
    add: () => { box.value = `${original} He can now lift 40 pounds.`; },
    uncite: () => { box.value = original; cited = false; },
    reset: () => { box.value = original; },
  };
  bench.querySelectorAll<HTMLButtonElement>('[data-try]').forEach((button) => button.addEventListener('click', () => {
    cited = true;
    edits[button.dataset.try ?? 'reset']?.();
    paint();
  }));
  paint();
}
