import { useEffect, useMemo, useRef, useState } from 'react';
import { checkDecision, claimTotals, daysLeft, money } from '../../src/core/index.ts';
import type { CaseFile, Decision } from '../../src/core/types.ts';
import { adjudicate } from '../../src/payer/index.ts';
import { Documents } from './Documents.tsx';
import { Outcome } from './Outcome.tsx';
import { Paper } from './Paper.tsx';
import { PrintLetter } from './PrintLetter.tsx';
import { Ribbon } from './Ribbon.tsx';
import { caseRows } from './rows.ts';
import { runFor } from './runs.ts';
import { Sign } from './Sign.tsx';
import { reopen, save, type Saved, useSaved } from './store.ts';
import { Trail } from './Trail.tsx';
import {
  dateText, changedFigure, daysText, isAbout, isDecided, isOpen, numberProofs, PATH_TEXT, type Proof, SOON, statementsOf, statusOf, tamper, withStatementText,
} from './view.ts';

/** The chosen sentence, and which of its numbered proofs is showing. */
export interface Selection { where: string; n: number | null }

const SURE: Record<Decision['confidence'], string> = {
  high: 'It is confident in this.', medium: 'It is fairly confident in this.', low: 'It is not sure of this. Read it closely.',
};

const isNarrow = () => matchMedia('(max-width: 900px)').matches;

export function Workspace({ file, saved }: { file: CaseFile; saved: Saved }) {
  const run = runFor(file.id);
  const original = run?.decision ?? null;
  const decision = saved.draft ?? original;
  const payer = saved.payer ?? null;
  const all = useSaved();

  const placed = useMemo(() => (decision ? statementsOf(decision) : []), [decision]);
  const proofs = useMemo(() => numberProofs(placed), [placed]);
  const check = useMemo(() => (decision ? checkDecision(file, decision) : null), [file, decision]);
  const originals = useMemo(() => new Map((original ? statementsOf(original) : []).map((p) => [p.where, p.statement.text])), [original]);

  // Open on the patient's chart rather than the payer's own letter.
  const opening = proofs.find((p) => !['denial_letter', 'payer_policy', 'billing_note'].includes(file.docs.find((d) => d.id === p.docId)?.kind ?? 'denial_letter')) ?? proofs[0];
  const [selection, setSelection] = useState<Selection | null>(() => {
    const first = opening;
    return first ? { where: first.usedBy[0]!, n: first.n } : null;
  });
  const [openDoc, setOpenDoc] = useState(() => opening?.docId ?? file.docs[0]?.id ?? '');
  const [side, setSide] = useState<'documents' | 'trail'>('documents');
  const [sheet, setSheet] = useState(false);
  const [justDecided, setJustDecided] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const closeSheet = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  // On a small screen the sheet covers the lower part, so keep the chosen sentence in view above it.
  const sheetFor = sheet && side === 'documents' ? selection?.where : undefined;
  useEffect(() => {
    if (!sheet || !isNarrow()) return;
    closeSheet.current?.focus({ preventScroll: true });
    if (sheetFor) desk.current?.querySelector(`[data-where="${sheetFor}"]`)?.scrollIntoView({ block: 'start' });
  }, [sheet, sheetFor]);

  const denied = claimTotals(file.claim).denied;
  const days = daysLeft(file);
  const decided = isDecided(statusOf(decision?.path ?? null, payer));
  const next = caseRows(all).find((r) => isOpen(r.status) && r.id !== file.id);

  const openSide = (which: 'documents' | 'trail') => {
    opener.current = document.activeElement as HTMLElement | null;
    setSide(which);
    setSheet(true);
  };
  const hideSheet = () => { setSheet(false); opener.current?.focus(); };

  const select = (s: Selection, wantsSheet: boolean) => {
    setSelection(s);
    const proof = proofs.find((p) => p.n === s.n);
    if (!proof) return;
    setOpenDoc(proof.docId);
    if (!wantsSheet) return setSide('documents');
    openSide('documents');
  };

  const goTo = (where: string) => {
    const el = document.querySelector(`[data-where="${where}"]`);
    el?.closest('details')?.setAttribute('open', '');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({ block: 'center', behavior: calm ? 'instant' : 'smooth' });
    el?.querySelector('textarea')?.focus({ preventScroll: true });
  };
  const pick = (proof: Proof) => {
    const where = selection && proof.usedBy.includes(selection.where) ? selection.where : proof.usedBy[0]!;
    setSelection({ where, n: proof.n });
    setSheet(false);
    setTimeout(() => goTo(where));
  };

  const edit = (where: string, text: string) => {
    if (decision && !payer) save(file.id, { draft: withStatementText(decision, where, text) });
  };
  /** A demonstration edit that the checker really does catch, or none. */
  const trial = useMemo(() => {
    if (!decision || payer || !check?.ok) return null;
    // A clinical measurement makes the point best, so look for one of those in every sentence first.
    for (const measured of [true, false]) {
      for (const { where, statement } of placed) {
        const text = statement.citations.length > 0 ? tamper(statement.text, measured) : null;
        if (!text || checkDecision(file, withStatementText(decision, where, text)).ok) continue;
        const mine = proofs.filter((p) => p.usedBy.includes(where));
        const figure = changedFigure(statement.text, text);
        return { where, text, n: (mine.find((p) => figure && new RegExp(`(?<!\\d)${figure}(?!\\d)`).test(p.quote)) ?? mine[0])?.n ?? null };
      }
    }
    return null;
  }, [file, decision, payer, check, placed, proofs]);
  const tryIt = ({ where, text, n }: { where: string; text: string; n: number | null }) => {
    edit(where, text);
    select({ where, n }, false);
    setTimeout(() => goTo(where));
  };

  const sign = (name: string) => {
    if (!decision || !check?.ok) return;
    save(file.id, { draft: decision, signedBy: name, payer: adjudicate(file, decision) });
    setJustDecided(true);
    window.scrollTo(0, 0);
  };

  const chosenBad = selection !== null && (check?.problems.some((p) => isAbout(p, selection.where)) ?? false);

  return (
    <>
      <main className="workspace">
        <a className="back" href="#/">All denied claims</a>
        <section className="claim" aria-label="The claim">
          <div className="claim-title">
            <h1>{file.claim.patient.name}</h1>
            <p>{file.title}</p>
          </div>
          <dl className="boxes">
            <div><dt>Payer</dt><dd>{file.claim.payer}</dd></div>
            <div><dt>Claim number</dt><dd>{file.claim.id}</dd></div>
            <div><dt>Visit</dt><dd>{[...new Set(file.claim.lines.map((l) => dateText(l.date)))].join(', ')}</dd></div>
            <div><dt>Amount denied</dt><dd>{money(denied)}</dd></div>
            <div className={!decided && days <= SOON ? 'soon' : undefined}>
              <dt>Dispute by</dt><dd>{dateText(file.disputeBy)}</dd><dd className="small">{decided ? 'Decided' : daysText(days)}</dd>
            </div>
          </dl>
        </section>

        {decision && payer && (
          <Outcome
            file={file} decision={decision} payer={payer} signedBy={saved.signedBy ?? ''} animate={justDecided}
            nextHref={next ? `#/case/${next.id}` : null} nextName={next?.file.claim.patient.name ?? ''}
            onReopen={() => { reopen(file.id); setJustDecided(false); }}
          />
        )}

        {decision ? (
          <section className="advice" aria-label="What Overturn found">
            <div data-where="whyDenied"><h2>Why it was denied</h2><p>{decision.whyDenied}</p>
              {check?.problems.filter((p) => p.where === 'whyDenied').map((p) => <p key={p.message} className="problem"><strong>Not proven.</strong> {p.message}</p>)}
            </div>
            <div><h2>Overturn recommends</h2><p><strong>{PATH_TEXT[decision.path]}.</strong> {SURE[decision.confidence]}</p></div>
          </section>
        ) : (
          <section className="advice" aria-label="What Overturn found">
            <div>
              <h2>{run ? 'Overturn did not finish this claim' : 'No recorded run yet'}</h2>
              <p>
                {run ? 'Its recorded run ended without a recommendation, so this one needs a person.' : 'Overturn has not worked this claim in the demo.'}{' '}
                The documents on file are below.
              </p>
            </div>
          </section>
        )}

        <div className="desk" ref={desk}>
          {decision && (
            <div className="left">
              {!payer && (
                <div className="hint">
                  <p>The number beside a sentence opens its proof. Edit any sentence: a figure the chart does not support locks signing.</p>
                  {trial && <button type="button" className="secondary" onClick={() => tryIt(trial)}>Try a wrong number</button>}
                </div>
              )}
              <Paper
                file={file} decision={decision} originals={originals} proofs={proofs} problems={check?.problems ?? []}
                selection={selection} locked={payer !== null} signedBy={saved.signedBy ?? null}
                onSelect={select} onEdit={edit}
                recorded={original ?? decision}
                onPlain={({ subject, question }) => {
                  if (payer) return;
                  save(file.id, {
                    draft: {
                      ...decision,
                      ...(decision.letter && subject !== undefined && { letter: { ...decision.letter, subject } }),
                      ...(decision.request && question !== undefined && { request: { ...decision.request, question } }),
                    },
                  });
                }}
              />
              {!payer && check && <Sign decision={decision} check={check} onGoTo={goTo} onSign={sign} />}
              {decision.letter && <button type="button" className="secondary print" onClick={() => window.print()}>Print the letter with its proof</button>}
            </div>
          )}

          <aside
            className="right" data-open={sheet || undefined} aria-label="Evidence"
            onKeyDown={(e) => { if (e.key === 'Escape' && sheet) hideSheet(); }}
          >
            <div className="right-inner">
              <div className="side-tabs">
                <button type="button" aria-pressed={side === 'documents'} onClick={() => setSide('documents')}>Documents on file ({file.docs.length})</button>
                {run && <button type="button" aria-pressed={side === 'trail'} onClick={() => setSide('trail')}>How it got here</button>}
                <button type="button" className="close-sheet" ref={closeSheet} onClick={hideSheet}>Close</button>
              </div>
              {side === 'trail' && run
                ? <Trail run={run} file={file} />
                : <Documents file={file} openDoc={openDoc} proofs={proofs} selection={selection} onOpen={(id) => { setOpenDoc(id); setSelection(null); }} onPick={pick} />}
            </div>
          </aside>

          {side === 'documents' && selection?.n != null && <Ribbon desk={desk} where={selection.where} n={selection.n} broken={chosenBad} />}
        </div>

        <div className="mobile-bar">
          <button type="button" className="secondary" onClick={() => openSide('documents')}>Documents ({file.docs.length})</button>
          {run && <button type="button" className="secondary" onClick={() => openSide('trail')}>How it got here</button>}
        </div>
      </main>
      {decision?.letter && <PrintLetter file={file} decision={decision} ok={check?.ok ?? false} signedBy={saved.signedBy ?? null} />}
    </>
  );
}

