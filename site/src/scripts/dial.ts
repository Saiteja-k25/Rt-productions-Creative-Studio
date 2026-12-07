import { gsap } from 'gsap';

/* The dial: a ring that slides in from the right; the menu items ride its left curve and the one at the
   red marker is the active one. Wheel, drag/swipe or the arrow keys turn it; a click turns it, then leaves. */
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- the page change: a red brush wipe ---------- */
/** 'out' slides the band in from the left until it covers the leaving page; 'in' slides it off to the right on the arriving one.
 *  The band moves inside a screen-sized drawing (1440 units wide): a layer twice the screen's width froze the hop for seconds. */
function curtainPlay(el: HTMLElement, dir: 'in' | 'out', done?: () => void) {
  const out = dir === 'out', name = el.querySelector('.pt__name');
  const band = el.querySelector('.pt__brush polygon') as SVGPolygonElement, o = { x: out ? -1944 : 0 };
  const draw = () => band.setAttribute('transform', `translate(${o.x.toFixed(1)} 0)`);
  draw();
  const tl = gsap.timeline({ onComplete: done }).set(el, { visibility: 'visible' })
    .to(o, { x: out ? 0 : 2333, duration: out ? 0.6 : 0.75, ease: 'power3.inOut', onUpdate: draw }, out ? 0 : 0.2)
    .fromTo(name, { autoAlpha: out ? 0 : 1, y: out ? 30 : 0 }, { autoAlpha: out ? 1 : 0, y: out ? 0 : -20, duration: out ? 0.35 : 0.25, ease: 'power3.out' }, out ? 0.42 : 0.1);
  if (out) tl.to({}, { duration: 0.18 });               // a beat on the red, with the name, before the page changes
  return tl;
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* arriving through the dial: the curtain (painted covered by the inline script in Header) lifts */
const curtain = document.querySelector<HTMLElement>('.pt--in');
if (curtain && root.classList.contains('pt-in')) {
  const done = () => { root.classList.remove('pt-in'); curtain.removeAttribute('style'); };
  if (reduce) done();
  else curtainPlay(curtain, 'in', done);
}

const dial = document.getElementById('dial') as HTMLDialogElement | null;
const btn = document.getElementById('menuBtn');
if (dial && btn) init(dial, btn);

function init(dial: HTMLDialogElement, btn: HTMLElement) {
  const q = <T extends Element = HTMLElement>(s: string) => dial.querySelector(s) as T;
  const items = Array.from(dial.querySelectorAll<HTMLAnchorElement>('.dial__item'));
  const arms = items.map((a) => a.parentElement as HTMLElement);
  const labels = items.map((a) => a.firstElementChild as HTMLElement);
  const N = items.length;
  const FOUNDER = items.findIndex((a) => a.getAttribute('href') === '/founder');
  const cur = Math.max(0, Number(dial.dataset.current));
  const ring = q('.dial__ring'), ticks = q<SVGGElement>('.dial__ticks'), words = q<SVGGElement>('.dial__words');
  const scrim = q('.dial__scrim'), nav = q('.dial__nav'), now = q('.dial__now'), word = q('[data-now-word]');
  const founder = q('.dial__founder'), out = q('.pt--out');
  const names = items.map((a) => (a.textContent || '').replace(/^\d+/, ''));
  const clampI = (i: number) => Math.max(0, Math.min(N - 1, i));

  const st = { a: cur, lean: 0 };                        // lean: degrees the wheel tips toward the item under the pointer
  let target = cur, shown = -1, step = 7, gap = 10, px = 50, zoneLeft = 0, fade = 52, R = 400;

  /** angle (deg, + is up) of an item d steps from the marker; a wider gap around the active one */
  const angle = (d: number) => Math.sign(d) * (step * Math.abs(d) + gap * Math.min(1, Math.abs(d)));

  /** sizes: desktop shows most of the ring at the right edge; phones show a slice of a ring wider than the screen */
  function layout() {
    const w = window.innerWidth, h = window.innerHeight, phone = w < 768;
    R = phone ? w * 1.04 : Math.min(h * 0.44, w * 0.3);
    const cx = phone ? w * 0.6 + R : w - 0.38 * R, edge = phone ? 14 : 24;
    [step, gap, fade] = phone ? [6, 9, 44] : [7, 10, 54];
    px = ((R + edge) * step * Math.PI) / 180;              // a drag of one step = one label spacing
    // the active word: as big as the room left of the ring allows
    const room = cx - R - edge - (phone ? 16 : 48);
    word.style.fontSize = '100px';
    const widest = Math.max(...names.map((n) => { word.textContent = n; return word.offsetWidth; }));
    const size = Math.min(phone ? 64 : Math.min(96, w * 0.055), (100 * room) / widest);
    word.style.fontSize = `${size}px`;
    shown = -1;
    const bigW = (widest * size) / 100;
    zoneLeft = phone ? 0 : cx - R - edge - bigW - 60;
    // Founder's card sits left of the word; where that's too tight it rises as a sheet from the bottom
    const fw = Math.min(400, cx - R - edge - bigW - 96);
    dial.classList.toggle('dial--sheet', phone || fw < 280);
    Object.entries({ '--R': R, '--cx': cx, '--cy': h / 2, '--gap': edge, '--fw': fw }).forEach(([k, v]) => dial.style.setProperty(k, `${v}px`));
  }

  let card = false;
  function setFounder(on: boolean) {
    if (on === card) return;
    card = on;
    if (on) {
      founder.hidden = false;
      if (!reduce) gsap.fromTo(founder, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' });
    } else if (reduce || !dial.open) founder.hidden = true;
    else gsap.to(founder, { autoAlpha: 0, duration: 0.2, onComplete: () => { if (!card) founder.hidden = true; } });
  }

  let dragging = false;
  function render() {
    const a = st.a, k = clampI(Math.round(a)), off = Math.abs(a - k);
    arms.forEach((arm, i) => {
      const d = i - a, th = angle(d);
      arm.style.transform = `rotate(${th.toFixed(2)}deg)`;
      arm.style.opacity = (1 - clamp01((Math.abs(th) - fade) / 14)).toFixed(3);
      labels[i].style.opacity = clamp01(Math.abs(d) * 1.8 - 0.25).toFixed(3);   // the one at the marker hands over to the big word
      items[i].classList.toggle('is-on', i === k);
    });
    ticks.setAttribute('transform', `rotate(${(-a * step + st.lean).toFixed(2)})`);
    words.setAttribute('transform', `rotate(${(-a * step * 0.5 + st.lean * 0.6).toFixed(2)})`);
    if (k !== shown) { shown = k; word.textContent = names[k]; }
    now.style.opacity = (1 - clamp01(off * 2.4)).toFixed(3);
    setFounder(k === FOUNDER && off < 0.12 && !dragging);
  }

  function turn(i: number, then?: () => void) {
    target = clampI(i);
    const dist = Math.abs(target - st.a);
    if (reduce || dist < 0.01) { st.a = target; render(); then?.(); return; }
    leanTo(0);
    gsap.to(st, { a: target, duration: Math.min(0.9, 0.35 + dist * 0.12), ease: 'power3.out', overwrite: 'auto', onUpdate: render, onComplete: then });
  }
  /** the wheel tips a few degrees toward the item you point at, as if it wants to turn there (labels stay put under the pointer) */
  function leanTo(deg: number) {
    if (reduce) return;
    gsap.to(st, { lean: deg, duration: 0.7, ease: 'power3.out', overwrite: 'auto', onUpdate: render });
  }
  /** turn to an item and give it focus, so Enter always means "the one at the marker" */
  function pick(i: number) {
    turn(i);
    items[target].focus({ preventScroll: true });
  }

  /* leaving: turn the chosen item to the marker, then the page change covers the screen and the next page lifts it */
  function go(i: number) {
    if (items[i].getAttribute('aria-current') === 'page') { turn(i, close); return; }   // already here
    turn(i, () => {
      const href = items[i].href;
      if (reduce) { location.href = href; return; }
      const name = names[i];
      try { sessionStorage.setItem('rt-pt', JSON.stringify({ name })); } catch { /* private mode: the next page just appears */ }
      const word = out.querySelector('[data-pt-word]') as HTMLElement;
      word.textContent = name;
      word.style.setProperty('--len', String(name.length));
      curtainPlay(out, 'out', () => { location.href = href; });
    });
  }

  let dragged = false;
  let unlean: ReturnType<typeof gsap.delayedCall> | null = null;
  items.forEach((a, i) => {
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch' || dragging) return;
      unlean?.kill();
      leanTo(Math.max(-12, Math.min(12, -(i - st.a) * step * 0.6)));
    });
    a.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      unlean = gsap.delayedCall(0.15, () => leanTo(0));     // a short wait, so moving between neighbours doesn't flick back
    });
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // new-tab clicks stay plain links
      e.preventDefault();
      if (!dragged) go(i);
    });
    // keyboard focus turns the ring; a mouse press must not, or the link slides out from under the pointer before the click
    a.addEventListener('focus', () => { if (!dragging && i !== target && a.matches(':focus-visible')) turn(i); });
  });
  now.addEventListener('click', () => items[shown].click());

  /* open / close */
  let y0 = 0, t0 = 0, closing = false;
  // scrolling the page puts the dial away; for the first moments the smooth scroll may still be settling, so follow it
  const onScroll = () => {
    if (performance.now() - t0 < 700) { y0 = window.scrollY; return; }
    if (Math.abs(window.scrollY - y0) > 40) close();
  };
  function open() {
    if (dial.open) return;
    dial.showModal();                                     // first: layout() measures, and a closed dialog has no size
    layout();
    gsap.killTweensOf(st);                                // showModal focuses the first link, which would turn the ring to Home
    st.a = target = cur; st.lean = 0;
    card = false; founder.hidden = true;
    render();
    btn.setAttribute('aria-expanded', 'true');
    items[cur].focus({ preventScroll: true });
    y0 = window.scrollY; t0 = performance.now();
    (founder.querySelector('img') as HTMLImageElement).loading = 'eager';   // fetch the portrait now, before Founder is reached
    window.addEventListener('scroll', onScroll, { passive: true });
    document.fonts.load("800 100px 'Anybody Variable'").then(() => { if (dial.open) { layout(); render(); } });
    if (reduce) return;
    gsap.timeline()
      .fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0)
      .fromTo(ring, { x: R * 1.25, rotation: -40 }, { x: 0, rotation: 0, duration: 1.0, ease: 'expo.out' }, 0)
      .fromTo(nav, { x: R * 0.5, opacity: 0 }, { x: 0, opacity: 1, duration: 0.9, ease: 'expo.out' }, 0.08)
      .fromTo(word, { yPercent: 105 }, { yPercent: 0, duration: 0.8, ease: 'expo.out' }, 0.3);
  }
  function close() {
    if (!dial.open || closing) return;
    closing = true;
    window.removeEventListener('scroll', onScroll);
    const done = () => { closing = false; dial.close(); gsap.set([scrim, ring, nav, now, founder], { clearProps: 'transform,opacity' }); };
    if (reduce) return done();
    gsap.timeline({ onComplete: done })
      .to([nav, now, founder], { opacity: 0, duration: 0.25, ease: 'power1.in' }, 0)
      .to(ring, { x: R * 1.25, rotation: -30, duration: 0.55, ease: 'power3.in' }, 0)
      .to(scrim, { opacity: 0, duration: 0.4, ease: 'power1.in' }, 0.15);
  }
  btn.addEventListener('click', open);
  q('.dial__x').addEventListener('click', close);
  scrim.addEventListener('click', close);
  dial.addEventListener('close', () => { btn.setAttribute('aria-expanded', 'false'); card = false; founder.hidden = true; });
  dial.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

  /* keys: arrows turn (up = the item above), Esc closes; keys that would scroll the page do nothing here */
  dial.addEventListener('keydown', (e) => {
    const at = items.indexOf(document.activeElement as HTMLAnchorElement);
    const from = at < 0 ? target : at;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); pick(clampI(from + (k === 'ArrowUp' ? 1 : -1))); }
    else if (k === 'Home' || k === 'End') { e.preventDefault(); pick(k === 'Home' ? 0 : N - 1); }
    else if ((k === ' ' && !(e.target instanceof HTMLButtonElement)) || k === 'PageUp' || k === 'PageDown') e.preventDefault();
  });

  /* wheel: over the ring and its words it turns; anywhere else it's a page scroll, which closes */
  let acc = 0, lastWheel = 0, lastStep = 0;
  dial.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (founder.contains(e.target as Node)) return;
    if (e.clientX < zoneLeft) { close(); return; }
    const t = performance.now();
    if (t - lastWheel > 220) acc = 0;
    lastWheel = t;
    acc += e.deltaY;
    if (Math.abs(acc) >= 60 && t - lastStep > 160) { pick(clampI(target + Math.sign(acc))); acc = 0; lastStep = t; }
  }, { passive: false });

  /* drag / swipe: the ring follows the finger, then settles on the nearest item */
  let drag: { y: number; a: number; id: number } | null = null;
  dial.addEventListener('pointerdown', (e) => {
    const el = e.target as Element;
    if (e.button || founder.contains(el) || el.closest('.dial__x') || e.clientX < zoneLeft) return;
    drag = { y: e.clientY, a: st.a, id: e.pointerId };
  });
  dial.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!dragging && Math.abs(dy) < 6) return;
    if (!dragging) { dragging = dragged = true; dial.setPointerCapture(e.pointerId); gsap.killTweensOf(st); }
    st.a = Math.max(-0.4, Math.min(N - 0.6, drag.a + dy / px));
    render();
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    if (dragging) { dragging = false; pick(Math.round(st.a)); setTimeout(() => { dragged = false; }); }   // after the click a drag ends with
  };
  dial.addEventListener('pointerup', end);
  dial.addEventListener('pointercancel', end);

  window.addEventListener('resize', () => { if (dial.open) { layout(); render(); } });
  // back/forward from the bfcache: the page comes back as we left it (dial open, faded out), so reset it
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    out.removeAttribute('style');
    if (dial.open) { closing = false; dial.close(); }
  });
}
