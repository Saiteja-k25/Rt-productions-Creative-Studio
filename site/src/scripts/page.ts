import Lenis from 'lenis';

/* Pages share Home's smooth scroll (none with reduced motion). */
export const lenis = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 1, autoRaf: true });

/* the logo steps aside while you scroll down (so big type never runs under it) and returns when you scroll up; the menu stays */
let lastY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  if (Math.abs(y - lastY) < 6) return;
  document.documentElement.classList.toggle('hdr-away', y > lastY && y > 80);
  lastY = y;
}, { passive: true });

/* Each big title fills its column's width (Anybody, like the billing block on Home), capped by the height. */
function fit() {
  document.querySelectorAll<HTMLElement>('[data-fit]').forEach((el) => {
    const box = el.parentElement as HTMLElement, cs = getComputedStyle(box);
    const W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    el.style.fontSize = '100px';
    el.style.fontSize = `${Math.min((100 * W) / el.offsetWidth, window.innerHeight * 0.42)}px`;
  });
}
fit();
document.fonts.load("800 100px 'Anybody Variable'").then(fit);
window.addEventListener('resize', fit);
