import type { CaseFile, CheckProblem } from '../../src/core/types.ts';
import { docTitle, flagged, pieces, type Placed, type Proof } from './view.ts';
import type { Selection } from './Workspace.tsx';

interface Props {
  file: CaseFile;
  placed: Placed;
  original: string;
  proofs: Proof[];
  problems: CheckProblem[];
  selection: Selection | null;
  locked: boolean;
  onSelect: (s: Selection, openSheet: boolean) => void;
  onEdit: (where: string, text: string) => void;
}

/**
 * One sentence or paragraph with its proof. The text you see is the lower layer, which can carry the highlighter; the
 * textarea on top is transparent and takes the typing. Both use the same type, so they wrap alike.
 */
export function StatementEditor({ file, placed, original, proofs, problems, selection, locked, onSelect, onEdit }: Props) {
  const { where, statement } = placed;
  const mine = proofs.filter((p) => p.usedBy.includes(where));
  const chosen = selection?.where === where;
  const bad = problems.length > 0;
  const id = `s-${where.replace(/\W+/g, '-')}`;
  const first = mine[0];
  const marks = flagged(statement.text, problems).map((r) => ({ ...r, value: 'bad' }));
  const edited = statement.text !== original;

  const says = mine.filter((p) => file.docs.some((d) => d.id === p.docId)).map((p) => (
    <p key={p.n} className="says">{docTitle(file, p.docId)} says: <q>{p.quote}</q></p>
  ));
  return (
    <div className="statement" data-where={where} data-chosen={chosen || undefined} data-bad={bad || undefined} data-cited={mine.length > 0 || undefined}>
      <div className="statement-main">
        <div className="statement-text">
          <div className="layer" aria-hidden="true">
            <span className="ink">
              {pieces(statement.text, marks).map((p, i) => (p.marks.length ? <span key={i} className="wrong">{p.text}</span> : p.text))}
            </span>
            {'\u200b'}
          </div>
          <textarea
            id={id}
            value={statement.text}
            readOnly={locked}
            rows={1}
            spellCheck={false}
            aria-label={mine.length ? `Sentence with proof ${mine.map((p) => p.n).join(', ')}` : 'Sentence with no proof needed'}
            aria-invalid={bad}
            aria-describedby={bad ? `${id}-problem` : undefined}
            onFocus={() => { if (!chosen) onSelect({ where, n: first?.n ?? null }, false); }}
            onChange={(e) => onEdit(where, e.target.value.replace(/\n/g, ' '))}
          />
        </div>
        {bad && (
          <div className="problem" id={`${id}-problem`}>
            {[...new Set(problems.map((p) => p.message))].map((m) => <p key={m}><strong>{m === 'This sentence is empty.' ? 'Missing.' : 'Not proven.'}</strong> {m}</p>)}
            {problems.some((p) => p.kind === 'unsupported_number' || p.kind === 'wrong_side') && (says.length > 3
              ? <details><summary>Show the {says.length} quotes cited for it</summary>{says}</details>
              : says)}
            {!locked && <p>Signing is locked until this is fixed.{edited && <> <button type="button" className="link" onClick={() => onEdit(where, original)}>Put the original words back</button></>}</p>}
          </div>
        )}
        {!bad && edited && !locked && (
          <p className="edited">
            You edited this. Its numbers, dates and codes still match the proof; the wording is yours to check.{' '}
            <button type="button" className="link" onClick={() => onEdit(where, original)}>Put the original words back</button>
          </p>
        )}
      </div>
      {mine.length > 0 && (
        <div className="proof-tabs">
          {mine.map((p) => (
            <button
              key={p.n}
              type="button"
              className="tab-n"
              aria-pressed={chosen && selection.n === p.n}
              aria-label={`Show proof ${p.n}, ${docTitle(file, p.docId)}`}
              title={docTitle(file, p.docId)}
              onClick={() => onSelect({ where, n: p.n }, true)}
            >
              {p.n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
