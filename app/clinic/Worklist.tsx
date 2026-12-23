import { money } from '../../src/core/index.ts';
import { Import } from './Import.tsx';
import { caseRows } from './rows.ts';
import type { Saved } from './store.ts';
import { dateText, daysText, isDecided, isOpen, PATH_TEXT, SOON, STATUS_TEXT, totals } from './view.ts';

export function Worklist({ saved }: { saved: Record<string, Saved> }) {
  const rows = caseRows(saved);
  const sum = totals(rows);
  return (
    <main className="worklist">
      <div className="worklist-head">
        <div>
          <h1>Denied claims</h1>
          <p>Overturn has read each chart and drafted the next step. Open a claim, check its proof, and sign.</p>
        </div>
        <dl className="boxes money">
          <div>
            <dt>Still in dispute</dt>
            <dd>{money(sum.atStake)}</dd>
            <dd className="small">{sum.open} {sum.open === 1 ? 'claim' : 'claims'} to work{sum.waiting > 0 && `, ${sum.waiting} waiting`}</dd>
          </div>
          <div className="recovered">
            <dt>Recovered so far</dt>
            <dd>{money(sum.recovered)}</dd>
            <dd className="small">{sum.closed} {sum.closed === 1 ? 'claim' : 'claims'} decided</dd>
          </div>
        </dl>
      </div>

      <table className="queue">
        <caption>
          {rows.some((r) => isOpen(r.status) && r.days >= 0 && r.days <= SOON)
            ? `Claims due within ${SOON} days come first, then the largest amounts.`
            : `Nothing is due within ${SOON} days, so the largest amounts come first.`}{' '}
          Days are counted from the date set in each made-up case, not from today.
        </caption>
        <thead>
          <tr>
            <th scope="col">Time to dispute</th>
            <th scope="col">Patient and payer</th>
            <th scope="col">Why it was denied</th>
            <th scope="col" className="num">Amount denied</th>
            <th scope="col">Overturn recommends</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={isDecided(r.status) ? 'closed' : undefined}>
              <td data-label="Time to dispute" className={!isDecided(r.status) && r.days <= SOON ? 'due soon' : 'due'}>
                <strong>{isDecided(r.status) ? 'Decided' : daysText(r.days)}</strong>
                <span>by {dateText(r.file.disputeBy)}</span>
              </td>
              <td data-label="Patient and payer" className="who">
                <a href={`#/case/${r.id}`}>{r.file.claim.patient.name}</a>
                <span>{r.file.claim.payer}</span>
              </td>
              <td data-label="Why it was denied" className="why">{r.file.title}</td>
              <td data-label="Amount denied" className="num amount">{money(r.denied)}</td>
              <td data-label="Overturn recommends">{r.decision ? PATH_TEXT[r.decision.path] : r.hasRun ? 'No recommendation' : 'No recorded run yet'}</td>
              <td data-label="Status" className={`status ${r.status}`}>
                {STATUS_TEXT[r.status]}{r.recovered > 0 && <strong> {money(r.recovered)}</strong>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Import />
    </main>
  );
}
