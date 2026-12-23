import { type RefObject, useEffect, useRef } from 'react';

const STEPS = 24;
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

interface Span { x: number; top: number; bottom: number }

/** A strip between two vertical edges, from fraction a to fraction b of the way across. A torn end is ragged. */
function strip(from: Span, to: Span, a: number, b: number, tornAt: 'a' | 'b' | null): string {
  const at = (t: number) => ({
    x: from.x + (to.x - from.x) * t,
    top: from.top + (to.top - from.top) * ease(t),
    bottom: from.bottom + (to.bottom - from.bottom) * ease(t),
  });
  const over: string[] = [];
  const under: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const p = at(a + ((b - a) * i) / STEPS);
    over.push(`${p.x.toFixed(1)},${p.top.toFixed(1)}`);
    under.unshift(`${p.x.toFixed(1)},${p.bottom.toFixed(1)}`);
  }
  const ragged = (t: number, down: boolean) => {
    const p = at(t);
    const teeth = Math.max(3, Math.round((p.bottom - p.top) / 7));
    const points = Array.from({ length: teeth - 1 }, (_, i) =>
      `${(p.x + (i % 2 ? 4 : -4)).toFixed(1)},${(p.top + ((p.bottom - p.top) * (i + 1)) / teeth).toFixed(1)}`);
    return down ? points : points.reverse();
  };
  return `M${[...over, ...(tornAt === 'b' ? ragged(b, true) : []), ...under, ...(tornAt === 'a' ? ragged(a, false) : [])].join('L')}Z`;
}

/**
 * The highlighter stroke that runs from the chosen sentence to the quote that proves it, and tears when the sentence
 * stops matching. Positions are read each frame while something is chosen, so it follows scrolling and typing.
 */
export function Ribbon({ desk, where, n, broken }: { desk: RefObject<HTMLElement | null>; where: string; n: number; broken: boolean }) {
  const left = useRef<SVGPathElement>(null);
  const right = useRef<SVGPathElement>(null);
  const state = useRef({ broken, changed: 0 });

  useEffect(() => {
    if (state.current.broken !== broken) state.current = { broken, changed: performance.now() };
  }, [broken]);

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const begun = performance.now();
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const root = desk.current;
      const a = root?.querySelector(`[data-where="${where}"] .statement-text`)?.getBoundingClientRect();
      const page = root?.querySelector('.doc-body')?.getBoundingClientRect();
      const marks = [...(root?.querySelectorAll(`.doc-body [data-proof~="${n}"]`) ?? [])].map((m) => m.getBoundingClientRect());
      const sheet = root?.querySelector('.sheet')?.getBoundingClientRect();
      const hide = () => { left.current?.setAttribute('d', ''); right.current?.setAttribute('d', ''); };
      if (!a || !page || !sheet || !marks.length || page.left < sheet.right - 1 || a.bottom < 0 || a.top > innerHeight) return hide();

      const now = performance.now();
      const reach = calm ? 1 : clamp((now - begun) / 380, 0, 1);
      const tear = !state.current.broken ? 0 : calm ? 1 : clamp((now - state.current.changed) / 180, 0, 1);
      const from: Span = { x: a.right, top: a.top + 2, bottom: a.bottom - 2 };
      const top = clamp(Math.min(...marks.map((m) => m.top)), page.top, page.bottom - 3);
      const to: Span = {
        x: Math.min(...marks.map((m) => m.left)),
        top,
        bottom: clamp(Math.max(...marks.map((m) => m.bottom)), top + 3, page.bottom),
      };
      const shown = ease(reach);
      if (tear > 0) {
        left.current?.setAttribute('d', strip(from, to, 0, 0.5 - 0.1 * tear, 'b'));
        right.current?.setAttribute('d', strip(from, to, 0.5 + 0.1 * tear, 1, 'a'));
      } else {
        left.current?.setAttribute('d', shown > 0 ? strip(from, to, 0, shown, null) : '');
        right.current?.setAttribute('d', '');
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [desk, where, n]);

  return (
    <svg className="ribbon" data-broken={broken || undefined} aria-hidden="true">
      <path ref={left} />
      <path ref={right} />
    </svg>
  );
}
