import Lenis from 'lenis';
import { gsap } from 'gsap';
import type { Pose, Reel, Stage } from './stage';
import { wireBrief, SERVICE_FOR } from './brief';

const root = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll(s)) as T[];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
root.classList.add(reduce ? 'reduce' : 'motion');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------- one clock: Lenis and the stage both run on gsap.ticker ---------- */
let lenis: Lenis | null = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, autoRaf: false });   // smooth, but it stops when you stop
  lenis.stop();
}
let stage: Stage | null = null;
let MARK_CY = 0.94;
let running = false;                                // the driver starts after the preloader
gsap.ticker.add((time) => {
  lenis?.raf(time * 1000);
  if (running) drive();
  if (stage) { if (!running) applyPose(1); stage.frame(time); }
});
gsap.ticker.lagSmoothing(0);

/* ---------- chapters: the spacers only give the page its length ---------- */
const IDS = ['top', 'work', 'studio', 'process', 'services', 'outro'] as const;   // 'outro' is the footer itself
type Id = (typeof IDS)[number];
let CH = {} as Record<Id, { top: number; h: number }>;
let vh = window.innerHeight, vw = window.innerWidth;
let ctaTop = Infinity;                              // page position of the footer's call to action
function measure() {
  vh = window.innerHeight; vw = window.innerWidth;
  IDS.forEach((id) => { const el = $(`[data-spacer="${id}"]`); CH[id] = { top: el.offsetTop, h: el.offsetHeight }; });
  measureReels();
  fitHero();
  fitBill();
  fitAsk();
  if (sceneMode()) fitScene();
  ctaTop = $('.foot__cta').getBoundingClientRect().top + window.scrollY;   // after fitAsk: the words set its height
}

/** The hero headline: one shared size from the longest line (each half-line on phones), capped by the height;
 *  the other lines stretch their width axis to end at the same edge. */
function fitHero() {
  const title = $('.hero__title');
  $$('.hero__title .hl, .hero__title .hs').forEach((u) => { u.style.fontVariationSettings = ''; });
  const units = $$(window.innerWidth < 768 ? '.hero__title .hs' : '.hero__title .hl');
  const W = title.clientWidth;
  title.style.fontSize = '100px';
  const at = (wdth: number) => units.map((u) => { u.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 800`; return u.offsetWidth; });
  const n = at(50), m = at(100), x = at(150);
  const size = Math.min((100 * W) / Math.max(...m), window.innerHeight * 0.11);
  const T = (100 * W) / size;
  title.style.fontSize = `${size.toFixed(1)}px`;
  units.forEach((u, i) => { u.style.fontVariationSettings = `'wdth' ${(50 + 100 * clamp((T - n[i]) / Math.max(1, x[i] - n[i]))).toFixed(1)}, 'wght' 800`; });
}

/** Studio's billing block: size each line (each word on phones) to fill the width at its final stretch. */
function fitBill() {
  // writes, then reads, in batches: two layouts in all, however many lines
  const lines = $$(window.innerWidth < 768 ? '.bw' : '.bl');
  $$('.bl, .bw').forEach((el) => { el.style.fontSize = ''; });
  const keep = $$('.bl').map((l) => l.style.fontVariationSettings);
  $$('.bl').forEach((l) => { l.style.fontVariationSettings = ''; });          // measure at the finished width
  const W = bill.clientWidth;                                                  // the column, before any test size
  lines.forEach((l) => { l.style.fontSize = '100px'; });
  const widths = lines.map((l) => l.scrollWidth);
  lines.forEach((l, i) => { l.style.fontSize = `${(100 * W) / widths[i]}px`; });
  // never taller than the room left under the studio text
  const room = (bill.parentElement as HTMLElement).clientHeight - $('.studio__text').offsetHeight - 24;
  const k = Math.min(1, room / bill.offsetHeight);
  if (k < 1) lines.forEach((l) => { l.style.fontSize = `${parseFloat(l.style.fontSize) * k}px`; });
  $$('.bl').forEach((l, i) => { l.style.fontVariationSettings = keep[i]; });
}
document.fonts.load("800 100px 'Anybody Variable'").then(() => measure());
/** progress through a slice of a chapter's spacer, 0..1 */
const part = (id: Id, s: number, from = 0, to = 1) => clamp((s - CH[id].top - from * CH[id].h) / ((to - from) * CH[id].h));
/** progress across an absolute window in viewport heights around a chapter's top */
const around = (id: Id, s: number, fromVh: number, toVh: number) => clamp((s - (CH[id].top + fromVh * vh)) / ((toVh - fromVh) * vh));

/* ---------- camera chapters ---------- */
const P = { h: 0 };                                 // preloader hand-off
let START: Pose, HERO: Pose, WORK: Pose, SVC: Pose, WRAP: Pose;
const cam = {} as Pose;                             // damped camera actually shown
const narrow = () => window.innerWidth < 768;
const logoPx = () => (narrow() ? window.innerWidth * 0.78 : Math.min(window.innerWidth * 0.46, 640));
function computePoses() {
  if (!stage) return;
  const d = stage.distanceFor(logoPx());
  const n = narrow();
  stage.setFog(d * 1.4, d * 3.4);
  START = { x: 0, y: MARK_CY, z: d, tx: 0, ty: MARK_CY, tz: 0, key: 1 };
  HERO = n
    ? { x: 0, y: MARK_CY + 0.75, z: d * 1.05, tx: 0, ty: MARK_CY - 2.6, tz: 0, key: 1 }
    : { x: 0, y: MARK_CY + 0.85, z: d * 1.32, tx: 0, ty: MARK_CY - 1.2, tz: 0, key: 1 };
  // Work: in front of the spiral, the front reel fills the view with the RT turning behind it
  WORK = stage.workPose(n);
  // Wrap: pulled far back, the RT sits small in the upper third above the contact copy
  WRAP = { x: 0, y: MARK_CY + 1.5, z: d * 1.9, tx: 0, ty: MARK_CY - (n ? 3.4 : 2.5), tz: 0, key: 0.7 };
  // Services: the wrap framing tilted down, so the RT sits above the frame, clear of the call sheet
  SVC = { ...WRAP, ty: WRAP.ty - d * 0.6 };
  if (cam.z === undefined) Object.assign(cam, START);
}
const mix = (a: Pose, b: Pose, t: number): Pose => {
  const o = {} as Pose;
  (Object.keys(a) as (keyof Pose)[]).forEach((k) => { o[k] = a[k] + (b[k] - a[k]) * t; });
  return o;
};
let target: Pose | null = null;
/** ease the shown camera toward the target: the float that makes the flythrough feel weighted */
function applyPose(k: number) {
  if (!stage || !START) return;
  const t = target || mix(START, HERO, P.h);
  (Object.keys(t) as (keyof Pose)[]).forEach((key) => { cam[key] += (t[key] - cam[key]) * k; });
  Object.assign(stage.pose, cam);
}

/* ---------- the driver: one scroll value -> every chapter ---------- */
let current: Id | '' = '';
const layers = Object.fromEntries(IDS.map((id) => [id, $(`[data-layer="${id}"]`)])) as Record<Id, HTMLElement>;
const cyc = $('#cyc');
const bill = $('.bill');
const billLines = $$('.bl');
const accNames = $$('.acc__name');
const accNotes = $$('.acc__note');
type Prop = 'fontVariationSettings' | 'color' | 'opacity' | 'transform';
/** writes a style value only when it changes, so idle frames don't re-layout the big type */
const last = new Map<HTMLElement, Partial<Record<Prop, string>>>();
const put = (el: HTMLElement, prop: Prop, v: string) => {
  const seen = last.get(el) ?? {};
  if (seen[prop] === v) return;
  seen[prop] = v;
  last.set(el, seen);
  el.style[prop] = v;
};

/* ---------- the footer ask: "Let's build your ___", the red word changes by itself ---------- */
const askTrack = $('.ask__track');
const askWords = $$('.ask__w');
const askN = askWords.length - 1;                   // the last word repeats the first, so the roll loops forward
const askNames = $$('[data-ask-word]');
const askK = { v: 0 };                              // which word shows (fractional while rolling)
let askShown = 0;
function showAsk() {
  put(askTrack, 'transform', `translateY(${(-askK.v * 0.88).toFixed(3)}em)`);
  const i = Math.round(askK.v) % askN;
  if (i === askShown) return;
  askShown = i;
  const word = (askWords[i].textContent || '').toLowerCase();
  askNames.forEach((n) => { n.textContent = word; });
}
// it rolls only while the footer is on screen; pointing at it or focusing it holds the word still
let askHold = false;
let askTimer: ReturnType<typeof gsap.delayedCall> | null = null;
function askStep() {
  gsap.to(askK, { v: Math.round(askK.v) + 1, duration: 0.8, ease: 'power3.inOut', onUpdate: showAsk,
    onComplete: () => { if (askK.v >= askN) { askK.v = 0; showAsk(); } } });
  askTimer = gsap.delayedCall(2.4, askStep);
}
function askCycle(on: boolean) {
  if (reduce || on === !!askTimer) return;
  if (on) askTimer = gsap.delayedCall(1.6, askStep);
  else { askTimer?.kill(); askTimer = null; }
}
const askEl = $('.ask');
['pointerenter', 'focusin'].forEach((e) => askEl.addEventListener(e, () => { askHold = true; }));
['pointerleave', 'focusout'].forEach((e) => askEl.addEventListener(e, () => { askHold = false; }));

/* ---------- the brief: the ask opens a form, which goes to the studio inbox through FormSubmit ---------- */
const brief = $<HTMLDialogElement>('#brief');
const briefForm = $<HTMLFormElement>('#briefForm');
function openBrief() {
  // tick the service for the word on screen, unless they already picked some
  const word = (askWords[Math.round(askK.v) % askN].textContent || '').toLowerCase();
  const box = briefForm.querySelector<HTMLInputElement>(`input[name="services"][value="${SERVICE_FOR[word]}"]`);
  if (box && !briefForm.querySelector('input[name="services"]:checked')) box.checked = true;
  lenis?.stop();
  brief.showModal();
  if (!reduce) gsap.fromTo(brief, { yPercent: 100 }, { yPercent: 0, duration: 0.8, ease: 'expo.out' });
}
$$('.ask__link, .ask__start').forEach((b) => b.addEventListener('click', openBrief));
$('.brief__x').addEventListener('click', () => brief.close());
brief.addEventListener('close', () => lenis?.start());
// Chrome can swallow a repeated Escape on a dialog; close it ourselves so Esc always works
brief.addEventListener('keydown', (e) => { if (e.key === 'Escape' && brief.open) { e.preventDefault(); brief.close(); } });
wireBrief(briefForm);
/** The lead fills the width (capped), and each word stretches its own width axis to fill the line at one height.
 *  Two batched measurements (every word at the narrowest and the widest stretch), then a straight-line fit:
 *  a word's width grows close to linearly with the axis, and two layouts keep it cheap on slow phones. */
function fitAsk() {
  const roll = askTrack.parentElement as HTMLElement, lead = $('.ask__lead'), H = window.innerHeight;
  const set = (wdth: number) => askWords.forEach((w) => { w.style.width = 'max-content'; w.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 800`; });
  lead.style.fontSize = '100px';
  roll.style.fontSize = `${window.innerWidth < 768 ? window.innerWidth * 0.17 : H * 0.24}px`;
  set(50);
  const W = roll.clientWidth * 0.99, leadW = lead.scrollWidth, narrow = askWords.map((w) => w.scrollWidth);
  set(150);
  const wide = askWords.map((w) => w.scrollWidth);
  lead.style.fontSize = `${Math.min((100 * W) / leadW, H * 0.12)}px`;
  askWords.forEach((w, i) => {
    const t = clamp((W - narrow[i]) / Math.max(1, wide[i] - narrow[i]));
    w.style.fontVariationSettings = `'wdth' ${(50 + 100 * t).toFixed(1)}, 'wght' 800`;
    w.style.width = '';
  });
}
const heroCopy = $('.hero__copy');

function drive() {
  const s = lenis ? lenis.scroll : window.scrollY;
  const mid = s + vh * 0.5;
  let cur: Id = 'top';
  IDS.forEach((id) => { if (id !== 'outro' && mid >= CH[id].top) cur = id; });   // the footer has its own rule below
  // the footer takes over as its call to action rises into view (its empty top half slides up over Services first)
  if (s + vh * 0.95 >= ctaTop) cur = 'outro';

  // the white cyc: the floor lifts into a wall for the light chapters, and lowers again after (short moves: no long empty stage)
  const inP = smooth(around('studio', s, -0.95, -0.5));
  const outP = smooth(around('services', s, -0.35, 0));
  // Services (a dark chapter) belongs to the lowered wall: until the wall is 90% down, Process keeps the stage,
  // or its card would show on the white wall before the wall even starts to move
  if (cur === 'services' && outP < 0.9) cur = 'process';
  // while the wall moves the stage is empty; the next chapter waits for it, except that Services already
  // comes in as the wall settles (90% down), so Process -> Services never sits on an empty stage
  const between = (inP > 0 && inP < 1) || (outP > 0 && outP < 0.9);
  root.classList.toggle('between', between);
  if (cur !== current && !between) setChapter(cur);

  // hero: the headline drifts up and the RT turns as you leave
  const ht = part('top', s, 0.25, 1);
  gsap.set(heroCopy, { y: -ht * 70, autoAlpha: 1 - smooth(clamp((ht - 0.1) / 0.45)) });   // gone before Work's title arrives

  // the reels: the helix rises with Work, turns reel by reel, then lifts away as the cyc arrives
  const rise = smooth(around('work', s, -0.8, 0.15));
  const focus = part('work', s, 0.12, 0.66) * (reelData.length - 1);   // every reel gets its turn before the cyc rises
  const away = smooth(around('studio', s, -1.2, -0.6));

  // camera: hero -> in front of the spiral -> (dark chapters) -> wrap; then the lights go down
  if (stage && START) {
    const pw = smooth(around('work', s, -0.75, 0.4));
    // while the wall lowers into Services the camera pulls back, the RT turns to face you and leaves the top of
    // the frame (never edge-on behind the call sheet); as the footer rises it comes back down above the CTA
    const pf = smooth(clamp((s + vh * 0.45 - CH.outro.top) / (vh * 0.45)));
    const pc = Math.max(outP, pf);
    const t = mix(mix(mix(mix(START, HERO, P.h), WORK, pw), SVC, outP), WRAP, pf);
    t.key *= 1 - 0.82 * pc;                           // a dim backdrop, so the headline and button stay clean
    target = t;
    applyPose(1 - Math.exp(-gsap.ticker.deltaRatio(60) / 60 * 6.5));
    stage.setSpin((smooth(part('top', s, 0.15, 1)) * 0.6 + focus * 0.22) * (1 - pc));
    stage.setSpiral(rise, focus, away);
    setInfo(Math.round(focus));
  } else driveReels(s);                               // no 3D: the same posters glide as a row

  const shown = inP > 0 && outP < 1;
  const tilt = inP < 1 ? 1 - inP : outP;
  gsap.set(cyc, { visibility: shown ? 'visible' : 'hidden', yPercent: tilt * 38, rotationX: tilt * 78, transformPerspective: 1300 });
  const lit = inP > 0.6 && outP < 0.4;
  if ((root.dataset.theme === 'light') !== lit) root.dataset.theme = lit ? 'light' : 'dark';
  stage?.setActive(!(inP >= 1 && outP <= 0));       // the wall covers the canvas: stop drawing it

  // studio: the billing lines stretch out to the full width, one after another, as you scroll in
  billLines.forEach((l, i) => {
    const t = smooth(around('studio', s, -0.45 + i * 0.2, 0.15 + i * 0.2));
    put(l, 'fontVariationSettings', `'wdth' ${(50 + 62 * t).toFixed(1)}, 'wght' ${(150 + 650 * t).toFixed(0)}`);
    put(l, 'opacity', (0.12 + 0.88 * t).toFixed(3));
  });

  // process: the active step swells to full width and weight, the others shrink back to outlines
  const raw = 3 * clamp(around('process', s, -0.3, 1.45));
  const a = Math.floor(raw) + smooth(smooth(raw - Math.floor(raw)));   // each step holds, then hands over quickly
  accNames.forEach((n, i) => {
    const c = clamp(1 - Math.abs(a - i));
    put(n, 'fontVariationSettings', `'wdth' ${(50 + 100 * c).toFixed(1)}, 'wght' ${(200 + 700 * c).toFixed(0)}`);
    put(n, 'color', `rgba(7,7,7,${smooth(clamp((c - 0.55) / 0.35)).toFixed(3)})`);
    put(accNotes[i], 'opacity', smooth(clamp((c - 0.6) / 0.4)).toFixed(3));
  });

  // phones: the Services stretch (from the wall settling to the footer rising) is split into one scene per service
  if (sceneMode()) {
    const end = ctaTop - vh * 0.95;
    const p = clamp((s - CH.services.top) / Math.max(1, end - CH.services.top));
    setScene(Math.min(sceneShots.length - 1, Math.floor(p * sceneShots.length)));
  }

  // the footer ask changes its word by itself while the footer is the chapter on screen
  askCycle(current === 'outro' && !askHold && !brief.open);
}

/* entering a chapter plays its text in (time-based, so it never stutters with uneven scroll) */
const played = new Set<Id>();
function setChapter(id: Id) {
  current = id;
  root.dataset.chapter = id;
  IDS.forEach((k) => layers[k].classList.toggle('is-active', k === id));
  if (reduce || played.has(id) || id === 'top') return;
  played.add(id);
  const L = layers[id];
  const lines = L.querySelectorAll('[data-lines] .line > span'), fades = L.querySelectorAll('[data-fade]');
  if (lines.length) gsap.fromTo(lines, { yPercent: 108 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay: 0.15 });
  if (fades.length) gsap.fromTo(fades, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, delay: 0.35 });
  if (id === 'outro') writeMark($('#fwipeR'), $('#fwipeT'), 0.45);   // bookend: the site closes by writing RT again
}

// headings written as plain text get the same masked line as the rest
$$('[data-lines]').forEach((el) => { if (!el.querySelector('.line')) el.innerHTML = `<span class="line"><span>${el.innerHTML}</span></span>`; });

/* ---------- work: the reels glide past as you scroll ---------- */
const track = $('#reels');
const items = $$('.reels__item');
const reelData = JSON.parse($('#reelData').textContent || '[]') as Record<string, string>[];
const infoClient = $('[data-w="client"]');
let centers: number[] = [];
function measureReels() { centers = items.map((el) => el.offsetLeft + el.offsetWidth / 2); }
let focused = 0;
function setInfo(i: number) {
  if (i === focused) return;
  focused = i;
  const write = () => { infoClient.textContent = reelData[i].client; };
  if (reduce) return write();
  gsap.timeline().to('#workInfo', { autoAlpha: 0, y: 8, duration: 0.18, ease: 'power2.in', onComplete: write })
    .to('#workInfo', { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' });
}
function driveReels(s: number) {
  if (!centers.length) return;
  const first = vw / 2 - centers[0], last = vw / 2 - centers[centers.length - 1];
  const enter = smooth(around('work', s, -0.6, 0.1));            // glide in from the right
  const run = part('work', s, 0.1, 0.86);                        // then travel the row
  const exit = smooth(around('studio', s, -1.1, -0.5));          // and slide out as the cyc rises
  const x = lerp(first, last, run) + (1 - enter) * vw * 0.75 - exit * vw * 0.6;
  gsap.set(track, { x });
  let best = 0, bd = Infinity;
  items.forEach((el, i) => {
    const off = centers[i] + x - vw / 2;
    const d = Math.abs(off);
    if (d < bd) { bd = d; best = i; }
    const k = Math.min(1, d / (vw * 0.55));
    gsap.set(el, { scale: 1 - k * 0.16, opacity: 1 - k * 0.6, rotationY: Math.max(-1, Math.min(1, off / vw)) * -16, transformPerspective: 1200 });
  });
  setInfo(best);
}

/* ---------- services: the monitor shows the row you point at ---------- */
const monitorName = $('#monitorName');
const shots = $$<HTMLImageElement>('.monitor__shot');
/** the monitor's photos load after the opening screen, and only where the monitor shows (it's hidden on phones) */
function loadShots() {
  (matchMedia('(min-width: 861px)').matches ? shots : sceneShots).forEach((img) => { if (!img.src && img.dataset.src) img.src = img.dataset.src; });
}

/* ---------- services on phones: one full-screen scene per service, cut by the scroll ---------- */
const sceneShots = $$<HTMLImageElement>('.scenes__shot');
const sceneCap = $('.scenes__cap');
const [sceneN, sceneA, sceneB, sceneWhat] = ['.scenes__n', '.scenes__a', '.scenes__b', '.scenes__what'].map((q) => $(q));
const sceneBars = $$('.scenes__bar i');
const sceneMode = () => window.innerWidth <= 860;
/** the scene's two lines end at one edge: one shared size from the longer, the other stretches its width axis */
function fitScene() {
  const lines = [sceneA, sceneB], W = sceneCap.clientWidth;
  const word = sceneA.parentElement as HTMLElement;
  word.style.fontSize = '100px';
  const at = (wdth: number) => lines.map((l) => { l.style.fontVariationSettings = `'wdth' ${wdth}, 'wght' 800`; return l.offsetWidth; });
  const n = at(50), m = at(100), x = at(150);
  const size = Math.min((100 * W) / Math.max(...m), window.innerHeight * 0.09);
  const T = (100 * W) / size;
  word.style.fontSize = `${size.toFixed(1)}px`;
  lines.forEach((l, i) => { l.style.fontVariationSettings = `'wdth' ${(50 + 100 * clamp((T - n[i]) / Math.max(1, x[i] - n[i]))).toFixed(1)}, 'wght' 800`; });
}
let scene = -1;
function setScene(i: number) {
  if (i === scene) return;
  const first = scene < 0;
  scene = i;
  sceneShots.forEach((im, k) => im.classList.toggle('is-on', k === i));
  sceneBars.forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.toggle('on', k === i); });
  const write = () => {
    const words = (sceneShots[i].dataset.name || '').split(' ');
    sceneA.textContent = words.slice(0, -1).join(' ');
    sceneB.textContent = words[words.length - 1];
    sceneWhat.textContent = sceneShots[i].dataset.what || '';
    sceneN.textContent = `${String(i + 1).padStart(2, '0')} / ${String(sceneShots.length).padStart(2, '0')}`;
    fitScene();
  };
  if (reduce || first) return write();
  gsap.timeline()
    .fromTo('.scenes__sweep', { y: -4 }, { y: () => ($('.scenes') as HTMLElement).offsetHeight, duration: 0.7, ease: 'power2.inOut' }, 0)
    .to(sceneCap, { autoAlpha: 0, y: 10, duration: 0.2, ease: 'power2.in', onComplete: write }, 0)
    .to(sceneCap, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.25);
}
$$('.sheet__row').forEach((row) => {
  const show = () => {
    const name = row.dataset.service || '';
    if (monitorName.textContent === name) return;
    shots.forEach((img) => img.classList.toggle('is-on', img.dataset.service === name));
    if (reduce) { monitorName.textContent = name; return; }
    gsap.timeline()
      .fromTo('.monitor__sweep', { y: -4 }, { y: () => ($('.monitor') as HTMLElement).offsetHeight, duration: 0.7, ease: 'power2.inOut' }, 0)
      .to(monitorName, { autoAlpha: 0, duration: 0.2, onComplete: () => { monitorName.textContent = name; } }, 0)
      .to(monitorName, { autoAlpha: 1, duration: 0.4 }, 0.3);
  };
  row.addEventListener('pointerenter', show);
});

/* the logo glides the stage back to the start */
$('.hdr__logo').addEventListener('click', (e) => { if (!lenis) return; e.preventDefault(); lenis.scrollTo(0, { duration: 1.6 }); });

/* ---------- the light follows you ---------- */
window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  stage?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1), gsap.ticker.time);
}, { passive: true });
$('.hero').addEventListener('pointerdown', (e) => {
  stage?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1), gsap.ticker.time);
});

/* phones: the address bar changes the height while scrolling; only re-measure on real resizes */
let lastW = window.innerWidth, lastH = window.innerHeight;
window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  if (touch && w === lastW && Math.abs(h - lastH) < 160) return;
  lastW = w; lastH = h;
  measure(); computePoses(); stage?.resize();
});

/* ---------- preloader: the brushstroke ---------- */
const R = { x0: 80, x1: 1690, y0: 40, y1: 1480 };
const T = { x0: 1400, x1: 3300, y0: 40, y1: 1560 };
const SL = 380;                                     // slant of the brush edge
const poly = (b: typeof R, p: number) => {
  const x = b.x0 + (b.x1 - b.x0 + SL) * p;
  return `${b.x0 - SL},${b.y0} ${x},${b.y0} ${x - SL},${b.y1} ${b.x0 - SL},${b.y1}`;
};
/** A red brush writes the R, then the T, through two slanted masks (preloader and footer share it). */
function writeMark(wr: Element, wt: Element, delay = 0) {
  const o = { r: 0, t: 0 };
  const draw = () => { wr.setAttribute('points', poly(R, o.r)); wt.setAttribute('points', poly(T, o.t)); };
  draw();
  return gsap.timeline({ onUpdate: draw, delay })
    .to(o, { r: 1, duration: 0.75, ease: 'power2.inOut' }, 0.1)
    .to(o, { t: 1, duration: 0.7, ease: 'power2.inOut' }, 0.6);
}
// the footer's giant RT waits, unwritten, until the wrap arrives
if (!reduce) ['#fwipeR', '#fwipeT'].forEach((sel) => $(sel).setAttribute('points', '0,0'));
function brush(): Promise<void> {
  const letters = gsap.utils.toArray<SVGUseElement>('.loader__ltr');
  const spread = letters.map((l) => { const b = l.getBBox(); return (1698 - (b.x + b.width / 2)) * 0.55; });
  return new Promise((done) => {
    writeMark($('#wipeR'), $('#wipeT'))
      .fromTo(letters, { opacity: 0, x: (i: number) => spread[i] }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out', stagger: 0.03 }, 1.05)
      .eventCallback('onComplete', () => done());
  });
}
/** The counter shows real loading: it can never run ahead of what has actually loaded. */
function counter(progress: () => number): Promise<void> {
  const el = $('#loaderCount'); const t0 = performance.now();
  return new Promise((done) => {
    const tick = () => {
      const v = Math.min(progress(), (performance.now() - t0) / 1800);
      el.textContent = String(Math.round(v * 100)).padStart(3, '0');
      if (v >= 1) { gsap.ticker.remove(tick); done(); }
    };
    gsap.ticker.add(tick);
  });
}

function heroIntro() {
  return gsap.timeline()
    .set(['.hero__title', '.hdr'], { autoAlpha: 1 })
    .fromTo('.hero__title .line > span', { yPercent: 108 }, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.1 }, 0)
    .fromTo('.hero__strike', { scaleX: 0, rotation: -4 }, { scaleX: 1, rotation: -4, duration: 0.6, ease: 'power3.inOut' }, 0.75)   // the brush strikes VIEWS
    .fromTo('[data-hero]', { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, 0.35)
    .fromTo('.hdr', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'power2.out' }, 0.2);
}

function handoff(): Promise<void> {
  const loader = $('#loader');
  const begin = () => { running = true; lenis?.start(); };
  return new Promise((done) => {
    const tl = gsap.timeline({ onComplete: done });
    if (stage) {
      tl.set(loader, { backgroundColor: 'transparent' }, 0)
        .to('#stage', { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .to('.loader__mark', { opacity: 0, duration: 0.5, ease: 'power1.inOut' }, 0.15)
        .to('.loader__ltr', { opacity: 0, y: -40, duration: 0.4, ease: 'power2.in', stagger: 0.015 }, 0)
        .to('.loader__count', { autoAlpha: 0, duration: 0.3 }, 0)
        .to(P, { h: 1, duration: 1.7, ease: 'power3.inOut' }, 0.35)
        .set(loader, { display: 'none' }, 0.65)
        .add(begin, 1.0)
        .add(heroIntro(), 1.0);
    } else {
      // no 3D yet (phones load it after this): the flat RT takes over from the loader's RT and glides up to its
      // hero spot, the way the camera carries the 3D RT on desktop, instead of the two crossfading in different places
      const fb = $('.hero__fallback'), flat = (fb.firstElementChild as Element).getBoundingClientRect();
      const from = $('.loader__mark').getBoundingClientRect(), box = fb.getBoundingClientRect();
      if (!reduce && flat.width > 0 && from.width > 0) {
        tl.from(fb, {
          x: `+=${from.left + from.width / 2 - (flat.left + flat.width / 2)}`, y: `+=${from.top + from.height / 2 - (flat.top + flat.height / 2)}`,
          scale: from.width / flat.width, transformOrigin: `${flat.left + flat.width / 2 - box.left}px ${flat.top + flat.height / 2 - box.top}px`,
          duration: 1.5, ease: 'power3.inOut', clearProps: 'transform',   // back to the CSS centring, so resizes still work
        }, 0.1);
      }
      tl.to(loader, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' }, 0)
        .set(loader, { display: 'none' }, 0.6)
        .add(begin, 0.3)
        .add(heroIntro(), 0.3);
    }
  });
}

/** If the 3D arrives after the loader's deadline, it fades in over the still RT instead of holding the page. */
function lateStage(s: Stage) {
  stage = s;
  s.prepareReels();
  computePoses();
  P.h = 1;
  Object.assign(cam, HERO);
  const canvas = $<HTMLCanvasElement>('#stage');
  canvas.style.display = 'block';
  gsap.to(canvas, { opacity: 1, duration: 0.9, ease: 'power2.out' });
  // the flat RT glides onto the spot where the 3D one appears while they crossfade, so the hero never jumps
  const fb = $('.hero__fallback'), flat = (fb.firstElementChild as Element).getBoundingClientRect();
  const to = s.markRect(HERO), box = fb.getBoundingClientRect();
  if (flat.width > 0) {
    gsap.to(fb, {
      x: `+=${to.left + to.width / 2 - (flat.left + flat.width / 2)}`, y: `+=${to.top + to.height / 2 - (flat.top + flat.height / 2)}`,
      scale: to.width / flat.width, transformOrigin: `${flat.left + flat.width / 2 - box.left}px ${flat.top + flat.height / 2 - box.top}px`,
      duration: 0.9, ease: 'power2.inOut',
    });
  }
  gsap.to(fb, { autoAlpha: 0, duration: 0.5, delay: 0.4, onComplete: () => root.classList.add('has-gl') });
}

/* ---------- boot ---------- */
async function boot() {
  // measured from navigation start, so a slow network can't stretch the loader past its deadline
  const DEADLINE = 2200;
  let loaded = 0;
  const add = (v: number) => { loaded = Math.min(1, loaded + v); };
  // arriving from another page through the dial: its curtain covers the opening, so the brush loader is skipped
  // (the 3D then arrives late and fades in over the still RT, as on phones)
  const fromPage = root.classList.contains('pt-in');
  if (fromPage) $('#loader').style.display = 'none';
  const intro = reduce || fromPage ? Promise.resolve() : Promise.all([brush(), counter(() => (performance.now() > DEADLINE ? 1 : loaded))]);
  // only the fonts the opening screen shows (Anybody now sets the hero headline)
  const fonts = Promise.all(['500 1em Switzer', '600 1em Switzer', "500 1em 'JetBrains Mono'", "800 1em 'Anybody Variable'"].map((f) => document.fonts.load(f))).then(() => add(0.3));
  const startGl = (): Promise<Stage | null> => import('./stage')
    .then(async (m) => {
      add(0.25);
      const s = await m.createStage($<HTMLCanvasElement>('#stage'), touch, reelData as unknown as Reel[]);
      MARK_CY = m.MARK_CY;
      add(0.2);
      await s.warm();
      add(0.25);
      return s;
    })
    .catch((err) => { console.warn('WebGL unavailable, showing the still version.', err); return null; });
  // phones load the 3D after the preloader, so it never competes with it for the main thread
  const gl = reduce || touch ? null : startGl();
  let glSettled = false;
  gl?.then(() => { glSettled = true; });
  if (!gl) add(0.7);
  await fonts;
  await intro;
  if (gl && glSettled) stage = await gl;
  else gl?.then((s) => { if (s) lateStage(s); });
  if (stage) root.classList.add('has-gl');
  window.scrollTo(0, 0);
  measure();
  computePoses();
  setTimeout(loadShots, 1500);                       // after the hand-off, so they never slow the opening
  if (reduce) { $('.hdr').style.visibility = 'visible'; return; }
  setChapter('top');
  await handoff();
  stage?.prepareReels();
  if (!gl) startGl().then((s) => { if (s) lateStage(s); });
}
boot();
