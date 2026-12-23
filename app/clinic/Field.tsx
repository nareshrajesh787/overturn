import type { CheckProblem } from '../../src/core/types.ts';
import { flagged, pieces } from './view.ts';

interface Props {
  where: string;
  label: string;
  value: string;
  original: string;
  problems: CheckProblem[];
  locked: boolean;
  onChange: (text: string) => void;
}

/** Editable text that carries no quotes of its own: the subject line, or the question. Its figures are still checked. */
export function Field({ where, label, value, original, problems, locked, onChange }: Props) {
  const mine = problems.filter((p) => p.where === where);
  const bad = mine.length > 0;
  const id = `f-${where.replace(/\W+/g, '-')}`;
  return (
    <div className="statement plain" data-where={where} data-bad={bad || undefined}>
      <div className="statement-main">
        <div className="statement-text">
          <div className="layer" aria-hidden="true">
            {pieces(value, flagged(value, mine).map((r) => ({ ...r, value: 'bad' })))
              .map((p, i) => (p.marks.length ? <span key={i} className="wrong">{p.text}</span> : p.text))}
            {'\u200b'}
          </div>
          <textarea
            rows={1} spellCheck={false} aria-label={label} value={value} readOnly={locked} aria-invalid={bad}
            aria-describedby={bad ? id : undefined} onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
          />
        </div>
        {bad && (
          <div className="problem" id={id}>
            {mine.map((p) => <p key={p.message}><strong>{p.kind === 'unsupported_number' ? 'Not proven.' : 'Needs a change.'}</strong> {p.message}</p>)}
            {!locked && (
              <p>
                Signing is locked until this is fixed.
                {value !== original && <> <button type="button" className="link" onClick={() => onChange(original)}>Put the original words back</button></>}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
