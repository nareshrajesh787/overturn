import { useEffect, useRef } from 'react';
import { claimTotals, money } from '../../src/core/index.ts';
import type { CaseFile, Decision, PayerDecision } from '../../src/core/types.ts';
import { answerFor } from '../../src/payer/index.ts';
import { outcomeOf, PATH_TEXT } from './view.ts';

interface Props {
  file: CaseFile;
  decision: Decision;
  payer: PayerDecision;
  signedBy: string;
  animate: boolean;
  nextHref: string | null;
  nextName: string;
  onReopen: () => void;
}

/** What happened. Mounted only after a person has decided, because the lesson gives the answer away. */
export function Outcome({ file, decision, payer, signedBy, animate, nextHref, nextName, onReopen }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (animate) heading.current?.focus({ preventScroll: true }); }, [animate]);

  const o = outcomeOf(decision.path, payer, money);
  const answer = answerFor(file.id);
  const right = decision.path === answer.path;
  const denied = claimTotals(file.claim).denied;
  const sent = decision.path === 'appeal' || decision.path === 'corrected_claim';

  return (
    <section className="outcome" data-tone={o.tone} data-animate={animate || undefined} aria-label="Result">
      <div className="stamps" aria-hidden="true">
        <span className="stamp denied" data-turned={o.overturned || undefined}>Denied</span>
        <span className="stamp result">{o.stamp}</span>
      </div>
      <div className="outcome-text">
        <h2 ref={heading} tabIndex={-1}>{o.headline}</h2>
        {sent && <blockquote><span className="who">{file.claim.payer} (simulated)</span>{payer.explanation}</blockquote>}
        {!sent && <p className="after">{payer.explanation}</p>}
        {payer.result === 'paid' && payer.recovered < denied && (
          <p className="after muted">That is the payer's own rate for these services. The clinic had billed {money(denied)} for them.</p>
        )}
        <div className="lesson">
          <h3>What this case teaches</h3>
          <p>{answer.lesson}</p>
          <p>
            {right
              ? `Overturn picked the right step: ${PATH_TEXT[answer.path].toLowerCase()}.`
              : `Overturn picked the wrong step here. The right one was: ${PATH_TEXT[answer.path].toLowerCase()}.`}
          </p>
        </div>
        <div className="actions">
          {nextHref ? <a className="primary" href={nextHref}>Next claim: {nextName}</a> : <a className="primary" href="#/">Back to all claims</a>}
          <button type="button" className="secondary" onClick={onReopen}>Undo and reopen</button>
          {signedBy && <span className="muted">Signed by {signedBy}</span>}
        </div>
      </div>
    </section>
  );
}
