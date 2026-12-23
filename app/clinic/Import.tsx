import { useEffect, useRef, useState } from 'react';
import { claimTotals, money, parseRemittance, RemittanceError } from '../../src/core/index.ts';
import type { Claim } from '../../src/core/types.ts';
import { CASES } from '../../src/data/index.ts';
import { SAMPLE_835 } from '../../src/data/sample835.ts';
import { denialReasons, wasDenied } from './view.ts';

type Result = { name: string; claims: Claim[] } | { name: string; error: string } | null;

const MAX_BYTES = 5_000_000;

/** Reads an 835 remittance in the browser. The file is kept in memory only: never uploaded, never stored. */
export function Import() {
  const [result, setResult] = useState<Result>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // A file let go just outside the box would otherwise replace this page.
  useEffect(() => {
    const stay = (e: DragEvent) => e.preventDefault();
    addEventListener('dragover', stay);
    addEventListener('drop', stay);
    return () => { removeEventListener('dragover', stay); removeEventListener('drop', stay); };
  }, []);

  const read = (name: string, text: string) => {
    try {
      setResult({ name, claims: parseRemittance(text) });
    } catch (e) {
      setResult({ name, error: e instanceof RemittanceError ? e.message : 'This file could not be read as an 835 remittance.' });
    }
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setResult({ name: file.name, error: 'This file is larger than 5 MB. Try a single remittance.' });
      return;
    }
    try {
      read(file.name, await file.text());
    } catch {
      setResult({ name: file.name, error: 'This file could not be opened. Choose it again.' });
    }
  };

  return (
    <section className="import" aria-labelledby="import-title">
      <div
        className={over ? 'drop over' : 'drop'}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void open(e.dataTransfer.files[0]); }}
      >
        <div>
          <h2 id="import-title">Read a remittance file</h2>
          <p>
            Drop an 835 file here to see which claims were denied and why. It is read in this browser tab. It is not
            uploaded or saved.
          </p>
        </div>
        <div className="actions">
          <button type="button" className="secondary" onClick={() => input.current?.click()}>Choose a file</button>
          <button type="button" className="secondary" onClick={() => read('the sample file', SAMPLE_835)}>Use the sample file</button>
          <input
            ref={input} type="file" hidden accept=".835,.txt,.edi,.x12,.era"
            onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }}
          />
        </div>
      </div>
      <div role="status">{result && <Report result={result} />}</div>
    </section>
  );
}

function Report({ result }: { result: NonNullable<Result> }) {
  if ('error' in result) {
    return <p className="import-error"><strong>Could not read {result.name}.</strong> {result.error}</p>;
  }
  const denied = result.claims.filter((c) => wasDenied(c, claimTotals(c).denied));
  const total = denied.reduce((sum, c) => sum + claimTotals(c).denied, 0);
  const shown = denied.slice(0, 50);
  return (
    <div className="report">
      <p>
        <strong>{result.claims.length} {result.claims.length === 1 ? 'claim' : 'claims'} in {result.name}.</strong>{' '}
        {denied.length === 0 ? 'None were denied.' : `${denied.length} denied, worth ${money(total)}.`}
      </p>
      {shown.length > 0 && (
        <ul>
          {shown.map((c, i) => {
            const known = CASES.find((k) => k.claim.id === c.id);
            return (
              <li key={`${c.id}-${i}`}>
                <span className="typed">{c.patient.name || 'Name not given'}</span>
                <span className="typed">{money(claimTotals(c).denied)}</span>
                <span>{denialReasons(c)}</span>
                {known
                  ? <a href={`#/case/${known.id}`}>Open this claim</a>
                  : <span className="muted">Not in the demo: working it needs the chart.</span>}
              </li>
            );
          })}
        </ul>
      )}
      {denied.length > shown.length && <p>Showing the first {shown.length}.</p>}
    </div>
  );
}
