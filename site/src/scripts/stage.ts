import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import mark3d from '../data/rt-mark-3d.json';

export type Pose = { x: number; y: number; z: number; tx: number; ty: number; tz: number; key: number };

// RT mark bounds in logo units (same coordinates as the SVG lockup)
const BX0 = 99.4, BX1 = 3263.9, BY0 = 87.9, BY1 = 1517;
const CX = (BX0 + BX1) / 2, CY = (BY0 + BY1) / 2;
const WORLD_W = 4;                                   // mark width in world units
const S = WORLD_W / (BX1 - BX0);
const MARK_H = (BY1 - BY0) * S;
const LIFT = 0.04;
export const MARK_CY = MARK_H / 2 + LIFT;           // mark centre height above the floor
const FOV = 30;

function shapes(): THREE.Shape[] {
  return (['r', 't'] as const).map((k) => {
    const [outer, ...holes] = (mark3d as Record<string, number[][][]>)[k];
    const v = (p: number[]) => new THREE.Vector2(p[0] - CX, -(p[1] - CY));
    const sh = new THREE.Shape(outer.map(v));
    holes.forEach((h) => sh.holes.push(new THREE.Path(h.map(v))));
    return sh;
  });
}

export type Reel = { client: string; logo: string; dark: boolean };

/** A client's card: only their logo, centred on a white or a black card (the side the logo reads best on). */
function posterTexture(r: Reel, renderer: THREE.WebGLRenderer) {
  const W = 720, H = 1280;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const img = new Image();
  img.src = r.logo;
  const ready = img.decode().catch(() => undefined);   // a logo that fails to load leaves a plain card, never a broken spiral
  const draw = () => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, r.dark ? '#141414' : '#f3f3f1'); bg.addColorStop(1, r.dark ? '#0a0a0a' : '#e2e2df');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (img.naturalWidth) {
      const k = Math.min((W * 0.74) / img.naturalWidth, (H * 0.36) / img.naturalHeight);   // wide logos by width, tall ones by height
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    }
    tex.needsUpdate = true;
  };
  return { tex, draw, ready };
}

export async function createStage(canvas: HTMLCanvasElement, mobile: boolean, reels: Reel[] = []) {
  // software WebGL (no GPU) is refused: those devices get the still RT instead of a stuttering one
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setClearColor(0x070707, 1);
  renderer.toneMapping = THREE.NeutralToneMapping;   // keeps the RT red saturated
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x070707, 9, 26);
  const pmrem = new THREE.PMREMGenerator(renderer);
  // reflections only on the lacquer: per-material env maps, so the floor stays black
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);

  // the red lacquer RT (decimated outlines, built once)
  // the RT modelled in Blender (rounded bevels); the code extrusion is only a fallback
  let geo: THREE.BufferGeometry;
  try {
    const gltf = await new GLTFLoader().loadAsync('/models/rt-mark.glb');
    const mesh = gltf.scene.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined;
    if (!mesh) throw new Error('no mesh in rt-mark.glb');
    geo = mesh.geometry;
  } catch (err) {
    console.warn('RT model unavailable, using the code extrusion.', err);
    const depth = 0.11 / S;
    geo = new THREE.ExtrudeGeometry(shapes(), {
      depth, bevelEnabled: true, bevelThickness: 12, bevelSize: 6, bevelSegments: 3, curveSegments: 1,
    });
    geo.translate(0, 0, -depth / 2);
    geo.scale(S, S, S);
    geo.computeVertexNormals();
  }
  const lacquer = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E42627'), roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env, envMapIntensity: 0.3,
  });
  const mark = new THREE.Mesh(geo, lacquer);
  mark.position.y = MARK_CY;
  scene.add(mark);

  // wet floor: a mirrored copy seen through a dark, partly transparent floor
  const reflMat = lacquer.clone();
  reflMat.envMapIntensity = 0.15;
  reflMat.color.multiplyScalar(0.7);
  const refl = new THREE.Mesh(geo, reflMat);
  refl.scale.y = -1;
  refl.position.y = -MARK_CY;
  scene.add(refl);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.72, metalness: 0, transparent: true, opacity: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // the reels: curved 9:16 posters on a helix around the RT; scroll turns it so each one swings to the front
  const RING_R = 3.4, CARD_H = 2.3, CARD_W = (CARD_H * 9) / 16;
  const STEP = 0.82;                                  // angle between reels (~47 degrees)
  const DROP = 0.85;                                  // each next reel sits lower: the helix
  const CARD_Y = MARK_CY + 0.25;
  const half = CARD_W / (2 * RING_R);
  const spiral = new THREE.Group();
  const spiralRefl = new THREE.Group();              // mirrored copy, seen through the wet floor
  const reflInner = new THREE.Group();
  spiralRefl.scale.y = -1;
  spiralRefl.add(reflInner);
  scene.add(spiral, spiralRefl);
  const cardMats: THREE.MeshBasicMaterial[] = [];
  const reflMats: THREE.MeshBasicMaterial[] = [];
  const posters: { tex: THREE.CanvasTexture; draw: () => void; ready: Promise<unknown> }[] = [];
  // the floor line clips both: reels emerge from the wet floor, reflections only exist beneath it
  renderer.localClippingEnabled = true;
  const aboveFloor = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
  const belowFloor = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
  reels.forEach((r, i) => {
    const poster = posterTexture(r, renderer);
    posters.push(poster);
    const tex = poster.tex;
    // an open cylinder slice centred on the axis: already curved and facing outwards at angle i*STEP
    const g = new THREE.CylinderGeometry(RING_R, RING_R, CARD_H, 24, 1, true, i * STEP - half, half * 2);
    const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, clippingPlanes: aboveFloor });
    const rm = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, clippingPlanes: belowFloor });
    const card = new THREE.Mesh(g, m);
    const rc = new THREE.Mesh(g, rm);
    card.position.y = rc.position.y = CARD_Y - i * DROP;
    spiral.add(card); reflInner.add(rc);
    cardMats.push(m); reflMats.push(rm);
  });
  spiral.visible = spiralRefl.visible = false;

  // light: one white key the visitor steers, one red rim behind, a whisper of fill
  scene.add(new THREE.HemisphereLight(0xffffff, 0x070707, 0.06));
  const key = new THREE.SpotLight(0xffffff, 140, 0, 0.42, 0.7, 2);
  key.position.set(2.2, 5.2, 5.5);
  scene.add(key, key.target);
  const rim = new THREE.PointLight(0xe42627, 7, 0, 2);
  rim.position.set(0, 0.8, -2.4);
  scene.add(rim);

  const pose: Pose = { x: 0, y: MARK_CY, z: 12, tx: 0, ty: MARK_CY, tz: 0, key: 1 };
  const aim = { x: 0.35, y: 0.25 };                  // pointer, -1..1
  const light = { x: 0.35, y: 0.25 };
  let lastPointer = -10;
  let active = true;

  /** Camera distance that shows the mark `px` wide at screen centre, straight on. */
  function distanceFor(px: number) {
    return (WORLD_W * window.innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * px);
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  resize();

  // quality governor: if frames stay slow, drop render resolution once rather than stutter
  let lastT = 0, slow = 0;
  function frame(t: number) {
    if (!active) { lastT = 0; return; }
    if (lastT) {
      slow = t - lastT > 0.024 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 45 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight, false); slow = 0; }
    }
    lastT = t;
    // idle: when nobody has moved or tapped for a moment, the light drifts by itself
    if (t - lastPointer > 2.5) {
      aim.x = Math.sin(t * 0.35) * 0.75;
      aim.y = 0.3 + Math.sin(t * 0.23) * 0.2;
    }
    light.x += (aim.x - light.x) * 0.06;
    light.y += (aim.y - light.y) * 0.06;
    key.position.set(light.x * 5.5, 4.2 + light.y * 2.2, 5.2);
    key.target.position.set(light.x * 1.4, MARK_CY + light.y * 0.4, 0);
    key.intensity = 75 * pose.key;
    rim.intensity = 4 * (0.35 + pose.key * 0.65);
    camera.position.set(pose.x, pose.y, pose.z);
    camera.lookAt(pose.tx, pose.ty, pose.tz);
    renderer.render(scene, camera);
  }

  return {
    pose,
    distanceFor,
    resize,
    frame,
    setPointer(nx: number, ny: number, t: number) { aim.x = nx; aim.y = ny; lastPointer = t; },
    setActive(v: boolean) { active = v; },
    /** turn the RT on its vertical axis (scroll orbits it like an object on a turntable) */
    setSpin(rad: number) { mark.rotation.y = rad; refl.rotation.y = rad; },
    /** rise 0..1 lifts the helix out of the floor, focus is the reel index at the front, away 0..1 sends it up and out */
    setSpiral(rise: number, focus: number, away: number) {
      const vis = rise > 0.001 && away < 0.999;
      spiral.visible = spiralRefl.visible = vis;
      if (!vis) return;
      const rot = -focus * STEP + (1 - rise) * 0.9 + away * 0.8;
      const y = focus * DROP - (1 - rise) * (CARD_H + 1.8) + away * 3.4;
      spiral.rotation.y = reflInner.rotation.y = rot;
      spiral.position.y = reflInner.position.y = y;
      cardMats.forEach((m, i) => {
        const k = Math.min(1, Math.abs(i - focus) * STEP / 1.3);   // reels turned away dim
        m.color.setScalar(1 - 0.55 * k);
        reflMats[i].color.setScalar((1 - 0.55 * k) * 0.35);
      });
    },
    /** draw and upload the cards one by one as their logos arrive, after the preloader (the spiral is hidden until Work) */
    async prepareReels() {
      for (const p of posters) {
        await p.ready;
        p.draw();
        renderer.initTexture(p.tex);
        await new Promise((r) => setTimeout(r, 40));
      }
    },
    /** camera for the Work chapter: the front reel fills the view, the RT turns behind it */
    workPose(narrow: boolean): Pose {
      const t = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const d = narrow ? CARD_W / (0.62 * t * camera.aspect) : CARD_H / (0.6 * t);
      return { x: 0, y: CARD_Y + 0.18, z: RING_R + d, tx: 0, ty: CARD_Y, tz: 0, key: 0.8 };
    },
    /** where the RT sits on screen (CSS px) for a camera pose, so a flat stand-in can land exactly on it */
    markRect(p: Pose) {
      const cam = camera.clone();
      cam.aspect = window.innerWidth / window.innerHeight;
      cam.updateProjectionMatrix();
      cam.position.set(p.x, p.y, p.z);
      cam.lookAt(p.tx, p.ty, p.tz);
      cam.updateMatrixWorld();
      if (!geo.boundingBox) geo.computeBoundingBox();
      const b = (geo.boundingBox as THREE.Box3).clone().translate(mark.position);
      const xs: number[] = [], ys: number[] = [];
      [b.min.x, b.max.x].forEach((x) => [b.min.y, b.max.y].forEach((y) => {
        const v = new THREE.Vector3(x, y, (b.min.z + b.max.z) / 2).project(cam);
        xs.push(((v.x + 1) / 2) * window.innerWidth);
        ys.push(((1 - v.y) / 2) * window.innerHeight);
      }));
      return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    },
    /** fog follows the camera distance so tall phone screens don't wash the mark out */
    setFog(near: number, far: number) { const f = scene.fog as THREE.Fog; f.near = near; f.far = far; },
    /** compile shaders and draw one frame so the hand-off never stutters */
    async warm() {
      spiral.visible = spiralRefl.visible = true;      // compile the reel shaders now, not when Work arrives
      await renderer.compileAsync(scene, camera);
      spiral.visible = spiralRefl.visible = false;
      renderer.render(scene, camera);
    },
  };
}

export type Stage = Awaited<ReturnType<typeof createStage>>;
