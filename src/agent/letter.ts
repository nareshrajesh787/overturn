/** Print-ready pages for a decision. Pure text in, HTML out; everything from the case or the model is escaped. */
import type { CaseFile, CheckResult, ClaimChange, Decision, Doc, Statement } from '../core/types.ts';

export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const e = escapeHtml;

export const PATH_NAME: Record<Decision['path'], string> = {
  appeal: 'Appeal the denial', corrected_claim: 'Send a corrected claim', need_info: 'Ask for missing information first', write_off: 'Do not dispute: the denial is correct or cannot be changed',
};
const PERSON = { therapist: 'the treating therapist', physician: 'the physician', front_desk: 'the front desk' };
const FIELD: Record<ClaimChange['field'], string> = { cpt: 'procedure code', modifiers: 'modifiers', units: 'units' };

export function longDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/** Titles often carry the date already. */
const docName = (doc: Doc): string => (doc.date && !/\d{4}/.test(doc.title) ? `${doc.title}, ${longDate(doc.date)}` : doc.title);

/** Numbers each distinct quote once, in the order it is first used. */
class Proof {
  private readonly items: { docId: string; quote: string }[] = [];
  private readonly file: CaseFile;
  constructor(file: CaseFile) { this.file = file; }

  cite(statement: Statement): string {
    const numbers = statement.citations.map((c) => {
      let i = this.items.findIndex((x) => x.docId === c.docId && x.quote === c.quote);
      if (i < 0) i = this.items.push({ docId: c.docId, quote: c.quote }) - 1;
      return i + 1;
    });
    const refs = [...new Set(numbers)].map((n) => `<a href="#proof-${n}">${n}</a>`).join(', ');
    return `${e(statement.text)}${refs ? `<sup>${refs}</sup>` : ''}`;
  }

  appendix(): string {
    if (!this.items.length) return '';
    const rows = this.items.map(({ docId, quote }, i) => {
      const doc = this.file.docs.find((d) => d.id === docId);
      return `<li id="proof-${i + 1}"><q>${e(quote)}</q><span>${e(doc ? docName(doc) : docId)}</span></li>`;
    });
    return `<section class="proof"><h2>Proof</h2><p>Each numbered statement above rests on these exact quotes from the record.</p><ol>${rows.join('')}</ol></section>`;
  }
}

const STYLE = `
@page { size: letter; margin: 1in; }
body { font: 11.5pt/1.5 Georgia, "Times New Roman", serif; font-variant-numeric: lining-nums; color: #111; max-width: 6.5in; margin: 1in auto; padding: 0 1rem; }
h1 { font-size: 13pt; margin: 1.5em 0 1em; } h2 { font-size: 12pt; } p { margin: 0 0 .9em; }
sup { font-size: 8pt; line-height: 0; } sup a { color: inherit; text-decoration: none; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: .1em 1.2em; margin: 1.5em 0; } dt { color: #555; } dd { margin: 0; }
.sign { margin-top: 2.5em; } .sign div { border-top: 1px solid #111; width: 3in; margin-top: 2.6em; padding-top: .2em; font-size: 9.5pt; }
.proof { break-before: page; } .proof li { margin-bottom: .9em; break-inside: avoid; } .proof span { display: block; font-size: 9.5pt; color: #444; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; } th, td { text-align: left; vertical-align: top; border-bottom: 1px solid #bbb; padding: .4em .6em .4em 0; }
.stop { border: 2px solid #a00; padding: .8em 1em; margin-bottom: 1.5em; } .draft { background: #fff3c4; border: 1px solid #b58900; padding: .5em 1em; margin-bottom: 1.5em; font-weight: bold; }
@media print { body { margin: 0; padding: 0; max-width: none; } .draft { display: none; } }`;

function page(title: string, body: string, check: CheckResult): string {
  const stop = check.ok ? '' : `<div class="stop"><strong>Do not send. This draft failed the fact check.</strong><ul>${check.problems.map((p) => `<li>${e(p.where)}: ${e(p.message)}</li>`).join('')}</ul></div>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${e(title)}</title><style>${STYLE}</style></head>
<body><div class="draft">Draft. Not reviewed, not sent.</div>${stop}${body}</body></html>
`;
}

function claimBox(file: CaseFile): string {
  const { claim } = file;
  const rows: [string, string][] = [
    ['Claim', claim.id], ['Patient', claim.patient.name], ['Date of birth', claim.patient.dob && longDate(claim.patient.dob)], ['Member ID', claim.patient.memberId],
    ['Date of service', [...new Set(claim.lines.map((l) => l.date))].filter(Boolean).map(longDate).join('; ')], ['Denied', longDate(file.deniedOn)],
  ];
  return `<dl>${rows.filter(([, value]) => value).map(([name, value]) => `<dt>${name}</dt><dd>${e(value)}</dd>`).join('')}</dl>`;
}

/** The page a person acts on, or null when there is nothing to send. */
export function renderPage(file: CaseFile, decision: Decision, check: CheckResult): { name: string; html: string } | null {
  const proof = new Proof(file);
  const { claim } = file;
  if (decision.path === 'appeal' && decision.letter) {
    const { letter } = decision;
    const enclosed = letter.attachments.map((id) => file.docs.find((d) => d.id === id)).filter((d) => d !== undefined);
    const body = `<p>${e(claim.provider)}</p><p>${e(longDate(file.today))}</p><p>${e(claim.payer)}<br>Claim appeals</p>
${claimBox(file)}<h1>${e(letter.subject)}</h1><p>To the claims reviewer:</p>
${letter.paragraphs.map((p) => `<p>${proof.cite(p)}</p>`).join('\n')}
<div class="sign"><p>Sincerely,</p><div>Signature</div><div>Name and title</div><div>Phone</div></div>
${enclosed.length ? `<h2>Enclosed</h2><ul>${enclosed.map((d) => `<li>${e(docName(d))}</li>`).join('')}</ul>` : ''}
${proof.appendix()}`;
    return { name: 'letter.html', html: page(letter.subject, body, check) };
  }
  if (decision.path === 'corrected_claim' && decision.changes) {
    const body = `<h1>Corrected claim: what to change</h1>${claimBox(file)}
<p>Send this as a correction of the original claim (a replacement claim or, for Medicare, a clerical error reopening), never as a new claim. Change only what is listed.</p>
<table><tr><th>Line</th><th>Change</th><th>From</th><th>To</th><th>Why</th></tr>${decision.changes.map((c) =>
    `<tr><td>${c.line}</td><td>${FIELD[c.field]}</td><td>${e(c.from) || 'none'}</td><td>${e(c.to) || 'none'}</td><td>${proof.cite(c.reason)}</td></tr>`).join('')}</table>
<div class="sign"><div>Approved by</div><div>Date</div></div>${proof.appendix()}`;
    return { name: 'corrected-claim.html', html: page(`Corrected claim ${claim.id}`, body, check) };
  }
  if (decision.path === 'need_info' && decision.request) {
    const body = `<h1>Question for ${PERSON[decision.request.to]}</h1>${claimBox(file)}<p>${e(decision.request.question)}</p><p>${e(decision.request.why)}</p>
<p>Please answer only from what you know or have on record. Do not change a past record; a late entry must be labelled as late and dated the day it is written.</p>
<div class="sign"><div>Answered by</div><div>Date</div></div>`;
    return { name: 'request.html', html: page(`Question about claim ${claim.id}`, body, check) };
  }
  return null;
}

export function summaryText(file: CaseFile, decision: Decision, check: CheckResult, daysLeft: number): string {
  const out = [
    `Claim ${file.claim.id}, ${file.claim.payer}`, '',
    `RECOMMENDATION: ${PATH_NAME[decision.path]} (confidence: ${decision.confidence})`,
    `Last day to dispute: ${longDate(file.disputeBy)} (${daysLeft < 0 ? 'passed' : `${daysLeft} days left`})`, '',
    'WHY IT WAS DENIED', decision.whyDenied, '', 'WHY THIS PATH',
  ];
  for (const s of decision.reasoning) {
    out.push(`- ${s.text}`);
    for (const c of s.citations) out.push(`    "${c.quote.replace(/\s+/g, ' ')}" (${file.docs.find((d) => d.id === c.docId)?.title ?? c.docId})`);
  }
  if (decision.changes) out.push('', 'CHANGES TO THE CLAIM', ...decision.changes.map((c) => `- Line ${c.line}, ${FIELD[c.field]}: ${c.from || 'none'} -> ${c.to || 'none'}`));
  if (decision.request) out.push('', `ASK ${PERSON[decision.request.to].toUpperCase()}`, decision.request.question, decision.request.why);
  out.push('', check.ok
    ? `FACT CHECK: passed (${check.statements} statements, ${check.citations} citations). It proves the quotes exist and the figures match. It does not prove the conclusion is right.`
    : `FACT CHECK: FAILED. Do not send this.\n${check.problems.map((p) => `- ${p.where}: ${p.message}`).join('\n')}`);
  out.push('', 'Nothing has been sent to anyone. A person at the clinic must read the record, decide and sign.');
  return `${out.join('\n')}\n`;
}
