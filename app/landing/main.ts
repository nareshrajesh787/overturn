/* The hero plays once, in under five seconds, and then belongs to the visitor. */
const stage = document.querySelector<HTMLElement>('.stage');
const buttons = [...document.querySelectorAll<HTMLButtonElement>('.steps button')];

function show(step: number): void {
  if (!stage) return;
  stage.classList.add('play');
  stage.dataset.step = String(step);
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === step)));
}

if (stage) {
  const timers: number[] = [];
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    timers.forEach((t) => clearTimeout(t));
    show(i + 1);
  }));
  if (stage.dataset.step === '1') {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0)));
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      if (stage.classList.contains('play')) return;
      [900, 2500, 4300].forEach((ms, i) => timers.push(window.setTimeout(() => show(i + 2), ms)));
    }, { threshold: 0.5 });
    seen.observe(stage);
  }
}

/* The cases, the checker and the recorded results load only when the visitor gets near them. */
function whenNear(selector: string, load: () => void): void {
  const target = document.querySelector(selector);
  if (!target) return;
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    near.disconnect();
    load();
  }, { rootMargin: '900px' });
  near.observe(target);
}

const bench = document.querySelector<HTMLElement>('.bench');
if (bench) whenNear('.bench', () => void import('./demo.ts').then((m) => m.startDemo(bench)));

const results = document.querySelector<HTMLElement>('.results');
if (results) whenNear('.how', () => void import('./results.ts').then((m) => m.showResults(results)));

const wall = document.querySelector<HTMLElement>('.wall');
if (wall) whenNear('.wall', () => void import('./wall.ts').then((m) => m.showWall(wall)));
