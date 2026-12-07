import { gsap } from 'gsap';
import { lenis } from './page';
import { wireBrief, SERVICE_FOR } from './brief';

/* /contact: Home's "Let's build your ___" full screen, the red word changing by itself; it leads to the brief below. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const form = document.getElementById('briefForm') as HTMLFormElement;
wireBrief(form);

const track = document.querySelector('.ask__track') as HTMLElement;
const roll = track.parentElement as HTMLElement;
const lead = document.querySelector('.ask__lead') as HTMLElement;
const words = Array.from(track.children) as HTMLElement[];
const N = words.length - 1;                               // the last word repeats the first, so the roll loops forward
const said = document.querySelector('[data-ask-word]') as HTMLElement;

/** as on Home's footer: the lead fills the width (capped), each word stretches its width axis to fill the line */
function fit() {
  const H = window.innerHeight;
  const set = (wdth: number) => words.forEach((w) => { w.style.width = 'max-content'; w.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 800`; });
  lead.style.fontSize = '100px';
  roll.style.fontSize = `${window.innerWidth < 768 ? window.innerWidth * 0.17 : H * 0.24}px`;
  set(50);
  const W = roll.clientWidth * 0.99, leadW = lead.scrollWidth, narrow = words.map((w) => w.scrollWidth);
  set(150);
  const wide = words.map((w) => w.scrollWidth);
  lead.style.fontSize = `${Math.min((100 * W) / leadW, H * 0.12)}px`;
  words.forEach((w, i) => {
    const t = clamp((W - narrow[i]) / Math.max(1, wide[i] - narrow[i]));
    w.style.fontVariationSettings = `'wdth' ${(50 + 100 * t).toFixed(1)}, 'wght' 800`;
    w.style.width = '';
  });
}
fit();
document.fonts.load("800 100px 'Anybody Variable'").then(fit);
window.addEventListener('resize', fit);

const k = { v: 0 };
const word = () => (words[Math.round(k.v) % N].textContent || '').toLowerCase();
let hold = false;
const ask = document.querySelector('.cask') as HTMLElement;
['pointerenter', 'focusin'].forEach((e) => ask.addEventListener(e, () => { hold = true; }));
['pointerleave', 'focusout'].forEach((e) => ask.addEventListener(e, () => { hold = false; }));
if (!reduce) {
  (function step() {
    gsap.delayedCall(2.4, () => {
      if (!hold) gsap.to(k, {
        v: Math.round(k.v) + 1, duration: 0.8, ease: 'power3.inOut',
        onUpdate: () => { track.style.transform = `translateY(${(-k.v * 0.88).toFixed(3)}em)`; },
        onComplete: () => { if (k.v >= N) { k.v = 0; track.style.transform = ''; } said.textContent = word(); },
      });
      step();
    });
  })();
}

/* the line and "Start your brief" glide down to the form, with the service for the word on screen ticked */
document.querySelectorAll<HTMLAnchorElement>('.cask a').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const box = form.querySelector<HTMLInputElement>(`input[name="services"][value="${SERVICE_FOR[word()]}"]`);
  if (box && !form.querySelector('input[name="services"]:checked')) box.checked = true;
  const target = document.getElementById('brief-form') as HTMLElement;
  const focus = () => (form.elements.namedItem('name') as HTMLInputElement).focus({ preventScroll: true });
  if (lenis) lenis.scrollTo(target, { offset: -24, duration: 1.2, onComplete: focus });
  else { target.scrollIntoView(); focus(); }
}));
