import { CPT, money } from '../../src/core/index.ts';
import type { CaseFile, CheckProblem, ClaimChange, Decision, ServiceLine } from '../../src/core/types.ts';
import { Field } from './Field.tsx';
import { StatementEditor } from './Statement.tsx';
import type { Selection } from './Workspace.tsx';
import { dateText, docTitle, isAbout, type Proof, statementsOf } from './view.ts';

interface Props {
  file: CaseFile;
  decision: Decision;
  originals: Map<string, string>;
  proofs: Proof[];
  problems: CheckProblem[];
  selection: Selection | null;
  locked: boolean;
  signedBy: string | null;
  onSelect: (s: Selection, openSheet: boolean) => void;
  onEdit: (where: string, text: string) => void;
  /** The recorded decision, for putting words back. */
  recorded: Decision;
  onPlain: (change: { subject?: string; question?: string }) => void;
}

const WHO = { therapist: 'the treating therapist', physician: 'the referring physician', front_desk: 'the front desk' };

/** The sheet on the left: the letter, the corrected claim, the question, or the case for writing it off. */
export function Paper(props: Props) {
  const { file, decision, originals, problems, signedBy, onEdit } = props;
  const placed = statementsOf(decision);
  const list = (prefix: string) => placed.filter((p) => p.where.startsWith(prefix)).map((p) => (
    <StatementEditor
      key={p.where} file={file} placed={p} original={originals.get(p.where) ?? p.statement.text} proofs={props.proofs}
      problems={problems.filter((x) => isAbout(x, p.where))} selection={props.selection} locked={props.locked}
      onSelect={props.onSelect} onEdit={onEdit}
    />
  ));
  const { path, letter, changes, request } = decision;
  const reasonsBad = problems.some((p) => p.where.startsWith('reasoning'));

  if (path === 'appeal' && letter) {
    return (
      <>
        <article className="sheet" aria-label="Appeal letter">
          <header className="letterhead">
            <strong>{file.claim.provider}</strong>
            <span>{dateText(file.today)}</span>
          </header>
          <p className="address">To: {file.claim.payer}, Appeals</p>
          <p className="address">
            Patient: {file.claim.patient.name}, member {file.claim.patient.memberId}<br />
            Claim: {file.claim.id}
          </p>
          <Field
            where="letter.subject" label="Subject line" value={letter.subject} original={props.recorded.letter?.subject ?? letter.subject}
            problems={problems} locked={props.locked} onChange={(subject) => props.onPlain({ subject })}
          />
          {list('letter.')}
          {signedBy && <p className="signature">{signedBy}</p>}
          {letter.attachments.length > 0 && (
            <div className="enclosed">
              <h3>Enclosed</h3>
              <ul>{letter.attachments.map((id) => <li key={id}>{docTitle(file, id)}</li>)}</ul>
            </div>
          )}
        </article>
        <details className="reasons" open={reasonsBad || undefined}>
          <summary>Why Overturn chose to appeal</summary>
          {list('reasoning')}
        </details>
      </>
    );
  }

  if (path === 'corrected_claim') {
    return (
      <>
        <article className="sheet" aria-label="Corrected claim">
          <h2>Corrected claim</h2>
          <Lines file={file} changes={changes ?? []} />
          <h3>Why each change is right</h3>
          {list('changes')}
          {signedBy && <p className="signature">{signedBy}</p>}
        </article>
        <details className="reasons" open={reasonsBad || undefined}>
          <summary>Why Overturn chose a corrected claim</summary>
          {list('reasoning')}
        </details>
      </>
    );
  }

  if (path === 'need_info') {
    return (
      <article className="sheet" aria-label="Question before sending">
        <h2>A question for {WHO[request?.to ?? 'therapist']}</h2>
        {request && (
          <>
            <Field
              where="request" label="The question" value={request.question} original={props.recorded.request?.question ?? request.question}
              problems={problems} locked={props.locked} onChange={(question) => props.onPlain({ question })}
            />
            <p className="aside">The figures in the question are checked against the file. The wording is yours to check.</p>
            <h3>Why it matters</h3>
            <p className="typed">{request.why}</p>
          </>
        )}
        <h3>What the records show</h3>
        {list('reasoning')}
        {signedBy && <p className="signature">{signedBy}</p>}
      </article>
    );
  }

  return (
    <article className="sheet" aria-label="Reasons to write this off">
      <h2>Why this should be written off</h2>
      {list('reasoning')}
      {signedBy && <p className="signature">{signedBy}</p>}
    </article>
  );
}

function Lines({ file, changes }: { file: CaseFile; changes: ClaimChange[] }) {
  const cell = (line: ServiceLine, field: ClaimChange['field'], now: string) => {
    const change = changes.find((c) => c.line === line.line && c.field === field);
    if (!change) return now || 'none';
    return <><del><span className="sr">was </span>{now || 'none'}</del> <ins><span className="sr">now </span>{change.to || 'none'}</ins></>;
  };
  return (
    <div className="scroll-x">
      <table className="lines">
        <thead><tr><th scope="col">Visit</th><th scope="col">Service</th><th scope="col">Modifier</th><th scope="col">Units</th><th scope="col" className="num">Billed</th></tr></thead>
        <tbody>
          {file.claim.lines.map((l) => (
            <tr key={l.line}>
              <td>{dateText(l.date)}</td>
              <td>{cell(l, 'cpt', l.cpt)}<span className="name">{CPT[l.cpt]?.name}</span></td>
              <td>{cell(l, 'modifiers', l.modifiers.join(', '))}</td>
              <td>{cell(l, 'units', String(l.units))}</td>
              <td className="num">{money(l.billed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
