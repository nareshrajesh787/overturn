import { useEffect } from 'react';
import { CASES } from '../../src/data/index.ts';
import { resetAll, useCaseId, useSaved } from './store.ts';
import { Workspace } from './Workspace.tsx';
import { Worklist } from './Worklist.tsx';

export function App() {
  const caseId = useCaseId();
  const saved = useSaved();
  const file = CASES.find((c) => c.id === caseId);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = file ? `${file.claim.patient.name} - Overturn` : 'Denied claims - Overturn clinic demo';
  }, [file]);

  return (
    <>
      <header className="bar">
        <a className="brand" href="../index.html">Overturn</a>
        <p className="demo-note">Demo: made-up patients, simulated payer.</p>
        {Object.keys(saved).length > 0 && (
          <button
            type="button"
            className="quiet"
            onClick={() => {
              if (confirm('Start the demo over? Your edits, signatures and results in this browser will be cleared.')) resetAll();
            }}
          >
            Start over
          </button>
        )}
      </header>
      {file ? <Workspace key={file.id} file={file} saved={saved[file.id] ?? {}} /> : <Worklist saved={saved} />}
    </>
  );
}
