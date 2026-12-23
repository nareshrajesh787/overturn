import type { CaseFile, Run } from '../../src/core/types.ts';
import { describeStep, runFacts } from './view.ts';

/** The agent's recorded steps, in order. */
export function Trail({ run, file }: { run: Run; file: CaseFile }) {
  return (
    <div className="trail" tabIndex={0} role="region" aria-label="How it got here">
      <p>{runFacts(run)}</p>
      <ol>
        {run.steps.map((step, i) => {
          const s = describeStep(step, file);
          return (
            <li key={i} data-kind={s.kind}>
              <strong>{s.title}</strong>
              {s.detail.map((d, k) => <span key={k}>{d}</span>)}
              <details>
                <summary>Show what came back</summary>
                <pre>{step.output}</pre>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
