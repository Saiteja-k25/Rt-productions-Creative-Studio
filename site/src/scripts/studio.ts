/* /studio: the manifesto lights up word by word with the scroll, then holds, fully lit, before the founder strip. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

const mani = document.querySelector<HTMLElement>('.mani');
if (mani && !reduce) {
  mani.classList.add('is-live');
  const words = Array.from(mani.querySelectorAll<HTMLElement>('.mw'));
  const N = words.length;
  const frame = () => {
    const len = Math.max(1, mani.offsetHeight - window.innerHeight);
    // a quarter screen of head start, so the first words are already lit when the page opens;
    // N + 6: the last word is lit with about a sixth of the scroll to spare, a hold on the finished line
    const lit = clamp((window.innerHeight * 0.25 - mani.getBoundingClientRect().top) / len) * (N + 6);
    words.forEach((w, i) => { w.style.opacity = (0.14 + 0.86 * clamp(lit - i)).toFixed(3); });
  };
  frame();
  window.addEventListener('scroll', frame, { passive: true });
  window.addEventListener('resize', frame);
}
