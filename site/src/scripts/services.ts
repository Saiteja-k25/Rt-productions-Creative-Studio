import { gsap } from 'gsap';

/* /services: the stage stays pinned; the name at this point of the scroll lights up and the monitor cuts to it. */
const show = document.querySelector<HTMLElement>('.show');
if (show) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  show.classList.add('is-live');
  const list = show.querySelector('.show__list') as HTMLElement;
  const names = Array.from(show.querySelectorAll<HTMLElement>('.show__name'));
  const lines = Array.from(show.querySelectorAll('.show__line')).map((l) => l.textContent || '');
  const shots = Array.from(show.querySelectorAll<HTMLImageElement>('.monitor__shot'));
  const monitor = show.querySelector('.show__monitor') as HTMLElement;
  const nameEl = show.querySelector('[data-show-name]') as HTMLElement;
  const whatEl = show.querySelector('[data-show-what]') as HTMLElement;
  const nEl = show.querySelector('[data-show-n]') as HTMLElement;
  const N = names.length;

  /** one shared width for all six names: the longest sets the size (condensed), the others stretch out to meet it */
  function fit() {
    const W = list.clientWidth, phone = window.innerWidth < 768;
    const set = (wdth: number) => names.forEach((n) => { n.style.fontSize = '100px'; n.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 800`; });
    const width = () => names.map((n) => (n.firstElementChild as HTMLElement).offsetWidth);
    set(50); const narrow = width();
    set(150); const wide = width();
    const size = Math.min((window.innerHeight * (phone ? 0.3 : 0.62)) / (N * 0.9), (100 * W) / Math.max(...narrow));
    const edge = Math.min((100 * W) / size, ...wide);              // in 100px units
    names.forEach((n, i) => {
      const t = clamp((edge - narrow[i]) / Math.max(1, wide[i] - narrow[i]));
      n.style.fontSize = `${size.toFixed(1)}px`;
      n.style.fontVariationSettings = `'wdth' ${(50 + 100 * t).toFixed(1)}, 'wght' 800`;
    });
  }

  let cur = -1;
  function setActive(i: number) {
    const first = cur < 0;
    cur = i;
    names.forEach((n, k) => n.classList.toggle('is-on', k === i));
    shots.forEach((s, k) => s.classList.toggle('is-on', k === i));
    nEl.textContent = String(i + 1).padStart(2, '0');
    const write = () => { nameEl.textContent = names[i].textContent; whatEl.textContent = lines[i]; };
    if (reduce || first) return write();
    gsap.timeline()
      .fromTo('.show .monitor__sweep', { y: -4 }, { y: monitor.offsetHeight, duration: 0.7, ease: 'power2.inOut' }, 0)
      .to([nameEl, whatEl], { autoAlpha: 0, duration: 0.2, onComplete: write }, 0)
      .to([nameEl, whatEl], { autoAlpha: 1, duration: 0.4 }, 0.3);
  }
  function frame() {
    const len = Math.max(1, show!.offsetHeight - window.innerHeight);
    const i = Math.min(N - 1, Math.floor(clamp(-show!.getBoundingClientRect().top / len) * N));
    if (i !== cur) setActive(i);
  }
  fit();
  frame();
  document.fonts.load("800 100px 'Anybody Variable'").then(fit);
  window.addEventListener('scroll', frame, { passive: true });
  window.addEventListener('resize', () => { fit(); frame(); });
}
