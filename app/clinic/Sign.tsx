import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { CheckResult, Decision } from '../../src/core/types.ts';
import { approveText, isAbout, lockReason, statementsOf } from './view.ts';

interface Props {
  decision: Decision;
  check: CheckResult;
  onGoTo: (where: string) => void;
  onSign: (name: string) => void;
}

/** Problems that belong to the whole decision rather than to a sentence on the page. */
const general = (decision: Decision, check: CheckResult) => {
  const places = statementsOf(decision).map((p) => p.where);
  return check.problems.filter((p) => !places.some((w) => isAbout(p, w)));
};

export function Sign({ decision, check, onGoTo, onSign }: Props) {
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const reason = lockReason(check.problems, name);
  const outward = decision.path === 'appeal' || decision.path === 'corrected_claim';
  const others = general(decision, check);
  /** Everything on the page a problem can point at, in reading order. */
  const firstBad = ['whyDenied', 'letter.subject', 'request', ...statementsOf(decision).map((s) => s.where)]
    .find((where) => check.problems.some((p) => isAbout(p, where)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (!check.ok) { if (firstBad) onGoTo(firstBad); return; }
    if (reason) { document.getElementById('signature')?.focus(); return; }
    setSending(true);
    timer.current = window.setTimeout(() => onSign(name.trim()), outward ? 1100 : 300);
  };

  return (
    <>
      <div className="check" role="status" data-locked={!check.ok || undefined}>
        {check.ok ? (
          <p>
            <strong>Quotes, numbers and dates check out.</strong> {check.citations} quotes found in the file.
          </p>
        ) : (
          <>
            <p>
              <strong>Signing is locked.</strong> {reason}
              {firstBad && <button type="button" className="link" onClick={() => onGoTo(firstBad)}>Show me</button>}
            </p>
            {others.map((p) => <p key={p.where + p.message}>{p.message}</p>)}
          </>
        )}
      </div>
      <form className="sign" onSubmit={submit}>
        <div className="sign-row">
          <label htmlFor="signature">
            <span>Your name</span>
            <input id="signature" autoComplete="off" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} disabled={sending} />
          </label>
          <button type="submit" className="primary" aria-disabled={reason !== null || sending} aria-describedby="sign-note">
            {sending ? (outward ? 'Sending to the simulated payer' : 'Saving') : approveText(decision)}
          </button>
        </div>
        <p className="note">
          The check covers quotes, numbers and dates. It cannot judge meaning: by signing, you confirm that what this says is right.
        </p>
        <p className="note" id="sign-note">
          {check.ok && reason ? `${reason} ` : ''}
          {outward ? 'This goes to the simulated payer, not a real one.' : 'Nothing goes to the payer.'}
        </p>
      </form>
    </>
  );
}
