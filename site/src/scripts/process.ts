/* /process: the stage stays pinned while the four words fill up in turn, like a progress bar with a red playhead. */
const fill = document.querySelector<HTMLElement>('.fill');
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** every word stretches its width axis so all four end at the same edge (Anybody, like Home's billing block).
 *  Two batched measurements (narrowest and widest stretch), then a straight-line fit, as on Home's footer. */
function fitWords() {
  if (!fill) return;
  const words = Array.from(fill.querySelectorAll<HTMLElement>('.fill__w'));
  const list = fill.querySelector('.fill__list') as HTMLElement, phone = window.innerWidth < 768;
  const T = phone ? list.clientWidth - 40 : list.clientWidth * 0.62 - 56;   // phones: the line sits under the word
  const set = (wdth: number) => words.forEach((w) => { w.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 800`; });
  set(50);
  const narrow = words.map((w) => (w.firstElementChild as HTMLElement).offsetWidth);
  set(150);
  const wide = words.map((w) => (w.firstElementChild as HTMLElement).offsetWidth);
  const W = Math.min(T, ...wide);                         // the shortest word at its widest sets the shared edge
  words.forEach((w, i) => {
    const t = clamp((W - narrow[i]) / Math.max(1, wide[i] - narrow[i]));
    w.style.fontVariationSettings = `'wdth' ${(50 + 100 * t).toFixed(1)}, 'wght' 800`;
  });
}
fitWords();
document.fonts.load("800 100px 'Anybody Variable'").then(fitWords);
window.addEventListener('resize', fitWords);

if (fill && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  fill.classList.add('is-live');
  const rows = Array.from(fill.querySelectorAll<HTMLElement>('.fill__row'));
  const words = rows.map((r) => r.querySelector('.fill__w') as HTMLElement);
  const bars = rows.map((r) => r.querySelector('.fill__bar') as HTMLElement);
  const N = rows.length;
  const frame = () => {
    const len = Math.max(1, fill.offsetHeight - window.innerHeight);
    // a small head start, so the first word is already filling when the page opens
    const p = clamp((len * 0.12 - fill.getBoundingClientRect().top) / len) * N;
    rows.forEach((r, i) => {
      const f = clamp((p - i) * 1.15);                    // each word holds full for a moment before the next starts
      words[i].style.setProperty('--p', f.toFixed(4));
      bars[i].style.opacity = f > 0 && f < 1 ? '1' : '0';
      r.classList.toggle('is-full', f >= 1);
    });
  };
  frame();
  window.addEventListener('scroll', frame, { passive: true });
  window.addEventListener('resize', frame);
}
