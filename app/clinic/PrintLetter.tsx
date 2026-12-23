import type { CaseFile, Decision } from '../../src/core/types.ts';
import { dateText, docTitle, numberProofs, statementsOf } from './view.ts';

/** Only visible on paper: the letter, then every quote it rests on, numbered to match. */
export function PrintLetter({ file, decision, ok, signedBy }: { file: CaseFile; decision: Decision; ok: boolean; signedBy: string | null }) {
  const placed = statementsOf(decision).filter((p) => p.where.startsWith('letter.'));
  const proofs = numberProofs(placed);
  const { claim } = file;
  return (
    <div className="print-letter">
      {!ok && <p className="print-warning">Draft. Parts of this letter are not proven by the file. Do not send.</p>}
      <p><strong>{claim.provider}</strong><br />{dateText(file.today)}</p>
      <p>To: {claim.payer}, Appeals</p>
      <p>
        Patient: {claim.patient.name}, born {dateText(claim.patient.dob)}<br />
        Member: {claim.patient.memberId}<br />
        Claim: {claim.id}
      </p>
      <p><strong>{decision.letter?.subject}</strong></p>
      {placed.map((p) => {
        const n = proofs.filter((x) => x.usedBy.includes(p.where)).map((x) => x.n);
        return <p key={p.where}>{p.statement.text}{n.length > 0 && <sup> [{n.join(', ')}]</sup>}</p>;
      })}
      {signedBy ? <p className="print-signature">{signedBy}</p> : <p><strong>Not signed yet</strong></p>}
      {decision.letter && decision.letter.attachments.length > 0 && (
        <><p>Enclosed:</p><ul>{decision.letter.attachments.map((id) => <li key={id}>{docTitle(file, id)}</li>)}</ul></>
      )}
      <section className="print-proof">
        <h2>Proof</h2>
        <p>Each number in the letter points to the words below, copied exactly from the record named.</p>
        <p className="print-demo">Overturn demo. The patient is made up and the payer is simulated.</p>
        <ol>
          {proofs.map((p) => {
            const doc = file.docs.find((d) => d.id === p.docId);
            return <li key={p.n} value={p.n}><strong>{doc?.title}{doc?.date && !doc.title.includes(dateText(doc.date)) && `, ${dateText(doc.date)}`}</strong><q>{p.quote}</q></li>;
          })}
        </ol>
      </section>
    </div>
  );
}
