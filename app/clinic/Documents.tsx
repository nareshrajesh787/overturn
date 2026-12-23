import { type CSSProperties, useEffect, useRef } from 'react';
import type { CaseFile } from '../../src/core/types.ts';
import type { Selection } from './Workspace.tsx';
import { dateText, findQuote, KIND_TEXT, layout, type Piece, pieces, type Proof, within } from './view.ts';

interface Props {
  file: CaseFile;
  openDoc: string;
  proofs: Proof[];
  selection: Selection | null;
  onOpen: (docId: string) => void;
  onPick: (proof: Proof) => void;
}

export function Documents({ file, openDoc, proofs, selection, onOpen, onPick }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLElement>(null);
  const doc = file.docs.find((d) => d.id === openDoc) ?? file.docs[0];
  const chosen = selection?.n ?? null;

  // Bring the chosen quote to the middle of the page; a newly opened document otherwise starts at the top.
  useEffect(() => {
    const box = body.current;
    if (!box) return;
    const tab = tabs.current?.querySelector<HTMLElement>('[aria-current]');
    if (tab && tabs.current) tabs.current.scrollLeft = tab.offsetLeft - 16;
    const mark = chosen === null ? null : box.querySelector(`[data-proof~="${chosen}"]`);
    if (!mark) {
      box.scrollTop = 0;
      return;
    }
    // The page may cut the pane off at the bottom, so aim for a third of the part that shows.
    const frame = box.getBoundingClientRect();
    const showing = Math.max(120, Math.min(frame.bottom, innerHeight) - frame.top);
    const top = mark.getBoundingClientRect().top - frame.top + box.scrollTop - showing / 3;
    const table = mark.closest('.table');
    if (table) {
      const offset = mark.getBoundingClientRect().left - table.getBoundingClientRect().left + table.scrollLeft;
      table.scrollLeft = offset < table.clientWidth * 0.6 ? 0 : offset - 48;
    }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top, behavior: calm ? 'instant' : 'smooth' });
  }, [chosen, selection?.where, doc?.id]);

  if (!doc) return <p className="empty">No documents on file for this claim.</p>;

  const here = proofs.filter((p) => p.docId === doc.id);
  const found = here.flatMap((p) => {
    const range = findQuote(doc.text, p.quote);
    return range ? [{ ...range, value: p }] : [];
  });
  const blocks = layout(doc.text);
  const columns = Math.max(40, ...blocks.filter((b) => b.kind === 'table').flatMap((b) => doc.text.slice(b.start, b.end).split('\n').map((l) => l.length)));
  const labelled = new Set<number>();
  const show = (piece: Piece<Proof>, i: number) => {
    if (!piece.marks.length) return piece.text;
    const target = piece.marks.find((p) => p.n === chosen) ?? piece.marks[0]!;
    const fresh = piece.marks.filter((p) => !labelled.has(p.n));
    fresh.forEach((p) => labelled.add(p.n));
    const pick = () => onPick(target);
    return (
      <mark
        key={i}
        data-proof={piece.marks.map((p) => p.n).join(' ')}
        data-chosen={target.n === chosen || undefined}
        {...(fresh.length
          ? { role: 'button', tabIndex: 0, 'aria-label': `Proof ${target.n}: ${target.quote}. Show the sentence that uses it.` }
          : {})}
        onClick={pick}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}
      >
        {fresh.map((p) => <span key={p.n} className="mark-n" aria-hidden="true">{p.n}</span>)}
        {piece.text}
      </mark>
    );
  };

  return (
    <div className="documents">
      <nav className="doc-list" ref={tabs} aria-label="Documents on file">
        {file.docs.map((d) => {
          const count = proofs.filter((p) => p.docId === d.id).length;
          return (
            <button key={d.id} type="button" aria-current={d.id === doc.id ? 'page' : undefined} onClick={() => onOpen(d.id)}>
              {d.title}
              {count > 0 && <span className="count">{count} {count === 1 ? 'quote' : 'quotes'}</span>}
            </button>
          );
        })}
      </nav>
      <div className="doc-body" ref={body} tabIndex={0} role="region" aria-label={doc.title}>
        <p className="doc-meta">{KIND_TEXT[doc.kind]}{doc.date && `, ${dateText(doc.date)}`}</p>
        <div className="doc-text" style={{ '--columns': columns } as CSSProperties}>
          {blocks.map((block) => {
            const raw = doc.text.slice(block.start, block.end);
            // Joined lines are shown with their spacing collapsed, so the first line's indent becomes padding.
            const text = block.kind === 'prose' ? raw.replaceAll('\n', ' ') : raw;
            const indent = block.kind === 'prose' ? /^ */.exec(raw)![0].length : 0;
            return <div key={block.start} className={block.kind} style={indent ? { paddingLeft: `${indent}ch` } : undefined}>{text ? pieces(text, within(found, block)).map(show) : '\u00a0'}</div>;
          })}
        </div>
      </div>
    </div>
  );
}
