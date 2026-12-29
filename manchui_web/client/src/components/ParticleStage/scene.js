import * as THREE from "three";
import { tilt, watchTilt } from "../../utils/tilt";
import { drawInk } from "./ink";
import { actSize, FLOW_SECONDS, GATHERED, pageSpot, relay } from "./particles";
import { bodyShadeVertex, dotsFragment, dotsVertex, dustFragment, dustVertex, glowFragment, glowVertex, inkFragment, inkVertex, shadeFragment, thingShadeVertex } from "./shaders";
import { THINGS } from "./things";
import Weaver from "./weave.worker.js?worker";
import dancerUrl from "./models/dancer.bin?url";
import dancerSmallUrl from "./models/dancer-s.bin?url";

/**
 * 점 무대
 * - 홈의 첫 화면: 화면 위에서 선이 흘러내려 시그니처 포즈를 한 댄서로 감긴다 (머리부터)
 * - 가입하기를 누르면 카메라가 댄서의 머리로 다가가고, 결이 머리부터 한 줄씩 풀려 한 점 둘레를 나란히 돌며 날아간다. 카메라가 따라가면 거기서 가입 페이지의 로고가 그려진다
 * - 가입 · 문의 · 굿즈: 궤도 한가운데에 그 페이지의 사물(things.js). 페이지를 옮기면 결이 한 줄씩 풀려 한 점 둘레를 한 바퀴 돌고 다음 사물로 그려진다
 * - 홈의 주요 활동: 빈자리에 활동마다 다른 사물이 같은 방식으로 이어진다. 거기서 페이지로 넘어가면 그 사물이 다음 사물이 된다
 * - 마우스는 조명이고(폰은 기울이면 조명과 시점이 움직인다), 사물을 누르면 한 바퀴 돈다
 * 모양을 얇게 썬 등고선을 따라 점을 놓고, 점은 짧은 토막이 되어 이어진 결로 보인다. 빛을 받을수록 굵고 어두운 곳은 비워진다
 * 홈의 큰 글자는 댄서와 겹치는 곳에서 면이 사라지고 결이 글자 색으로 물든다 (ink.js)
 * 카메라는 흔들지 않는다 (멀미). 화면이 작을수록 점을 적게 받고 적게 그린다
 */
const CAPACITY = 190000;
/** 이보다 많은 픽셀은 그리지 않는다: 큰 고해상도 화면에서는 조금 성기게 그려 늘린다 */
const MAX_PIXELS = 4.2e6;
/** 결과 결 사이, 결을 이루는 점과 점 사이 (px) */
const GAP = 6.2, STEP = 3.6;
/** 사물 둘레를 도는 궤도의 점 비율과, 결이 지나는 반지름들 */
const RING_SHARE = 0.27;
const STRANDS = [1.17, 1.2, 1.25, 1.27, 1.34, 1.43, 1.46, 1.58];
const FOV = 26;
/** 로고 두 장이 번갈아 나올 때 한 장이 머무는 시간(초) */
const HOLD_SECONDS = 6;
const SWAP_SECONDS = 1.5;
/** 홈으로 돌아갈 때 사물이 선으로 풀리는 시간(초) */
const LEAVE_SECONDS = 0.7;
const RETURN_SECONDS = 1.8; // 다른 페이지에서 홈으로 돌아올 때 다이브를 거꾸로 되감는 시간
const DUST = 1100;
/**
 * 댄서 → 페이지. 카메라는 trip.t(0~1) 하나를 따라 한 줄의 길을 가고, 처음과 끝에서만 멈춘다 (travel).
 * BEHIND: 댄서를 돌아 뒤통수 바로 뒤에 닿는 때 · INSIDE: 머리 한가운데를 지나는 때
 * DIVE_UNRAVEL: 머리부터 결이 풀리기 시작하는 때 · DIVE_TURN: 풀린 결이 사물 쪽으로 날아가기 시작하는 때
 * UNRAVELED: 댄서가 발끝까지 다 풀리는 uMorph (shaders.js 의 voyage 에서 GO 로 떠나는 때의 끝쯤)
 */
const BEHIND = 0.34, INSIDE = 0.52;
const DIVE_UNRAVEL = 0.14, DIVE_TURN = 0.56, UNRAVELED = 0.32;
/** 뒤통수 뒤에 닿은 카메라와 머리 가운데 사이 (m): 가로 화면 · 세로 화면 */
const NEAR = [0.55, 0.85];
/** 풀린 결이 처음 모여 도는 데: 머리 가운데에서 앞으로 (m). 가로 화면 · 세로 화면 */
const HUB_AHEAD = [0.95, 0.85];
/** 페이지의 카메라 자리 */
const PAGE_EYE = new THREE.Vector3(1.2, 1.52, 0);
/**
 * 댄서가 처음 그려질 때: 선은 머리 위 한 점(화면 한 장 높이 위)에서 흘러내리고, 카메라는 그 점을 한가운데 두고 시작해 흐름을 따라 내려온다.
 * 예전에 주요 행적의 마지막 마름모에서 선이 흘러나와 스크롤을 따라 댄서가 되던 것처럼, 흐름이 늘 화면 가운데에 있다. 화면 높이에 곱하는 값
 */
const CRANE = 1;
/**
 * 카메라가 다 내려오는 때 (그리는 시간에 대한 몫). 먼저 내려온 선이 머리에 닿고(0.24) 그리는 자리가 화면 가운데를 지날 무렵이다.
 * 선과 같은 빠르기로 내려오게 처음부터 빨리 내려와 끝에서 멎는다 (shaders.js 의 turnOf · pour 를 따른 값)
 */
const CRANE_SPAN = 0.4;
const craneDown = (x) => 1 - (1 - x) ** 3 * (1 + 3 * x);

const rad = THREE.MathUtils.degToRad;
const mix = (a, b, t) => a + (b - a) * t;
/** 가림 메시의 이 마감 번호는 비치는 면 (shaders.js 의 thingShadeVertex) */
const CLEAR = 9;
/** 토막을 늘리는 한도. 더 길면 굽은 줄이 각져 보인다 */
const LONGEST = new THREE.Vector2(3, 3);
/** 촘촘히 놓은 사물(things.js 의 dense)은 덜 늘려서 모서리 밖으로 삐져나오지 않게 하되, 이보다 짧게는 안 한다 */
const SHORTEST = new THREE.Vector2(1, 1);
/** 큰 글자가 다른 글자로 바뀌는 시간(초)과, 그중 앞 글자가 사라지는 몫 */
const TURN_SECONDS = 0.65, TURN_AWAY = 0.38;
const AWAY_SECONDS = 0.6; // 내려갈 때 큰 글자가 줄로 풀려 사라지는 시간 (올라오면 같은 길로 돌아온다)
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const span = (v, a, b) => clamp01((v - a) / (b - a));
const inOut = (t) => t * t * t * (t * (6 * t - 15) + 10);
/**
 * 마디 [때, 값] 들을 지나는 매끈한 곡선. 마디 사이에서 값이 넘치지 않고(단조 3차), 첫 마디와 끝 마디에서만 멈춘다.
 * 오르다 내리는 마디에서는 그 값만 잠깐 멈추고, 다른 값이 움직이고 있으면 카메라는 멈추지 않는다
 */
const glide = (keys, t) => {
  const n = keys.length - 1;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n][0]) return keys[n][1];
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const slope = (k) => {
    if (k === 0 || k === n) return 0;
    const [t0, v0] = keys[k - 1], [t1, v1] = keys[k], [t2, v2] = keys[k + 1];
    const d0 = (v1 - v0) / (t1 - t0), d1 = (v2 - v1) / (t2 - t1);
    if (d0 * d1 <= 0) return 0;
    const w0 = 2 * (t2 - t1) + (t1 - t0), w1 = (t2 - t1) + 2 * (t1 - t0);
    return (w0 + w1) / (w0 / d0 + w1 / d1);
  };
  const [ta, va] = keys[i], [tb, vb] = keys[i + 1], h = tb - ta, s = (t - ta) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * va + (s3 - 2 * s2 + s) * slope(i) * h + (3 * s2 - 2 * s3) * vb + (s3 - s2) * slope(i + 1) * h;
};
/** 화면이 작으면 모양도 작게 그려지니 그만큼 점을 줄인다. 1440×860 이 1, 폰(390×844)은 0.3 쯤 */
const keepFor = (w, h) => Math.min(1, Math.max(0.26, ((w * h) / 1238400) ** 0.9));

/** 로고가 휘는 반지름 (shaders.js 와 같은 값) */
const BEND = 1.02;
const UP = new THREE.Vector3(0, 1, 0);
/** 댄서를 썬 방향 (누르기 전의 댄서 좌표) */
const BODY_GRAIN = [-0.064, 0.985, 0.16];

/** 댄서를 눌렀는지 볼 때 쓰는 대강의 몸: [끝, 끝, 굵기] */
const BODY = [
  [[-0.01, 0.9, 0], [-0.04, 1.28, 0], 0.18], [[-0.04, 1.28, 0], [-0.06, 1.45, 0], 0.17], [[-0.06, 1.45, 0], [-0.05, 1.64, 0], 0.075],
  [[-0.075, 1.72, 0], [-0.02, 1.7, 0], 0.1], [[-0.02, 1.77, 0], [0.08, 1.785, 0], 0.03], [[-0.035, 1.445, 0.165], [0.23, 1.53, 0.235], 0.09], [[0.23, 1.53, 0.235], [0.185, 1.72, 0.085], 0.065],
  [[0.19, 1.69, 0.09], [0.135, 1.715, 0.02], 0.055], [[-0.06, 1.42, -0.17], [-0.15, 1.15, -0.27], 0.09], [[-0.15, 1.15, -0.27], [0.02, 0.985, -0.17], 0.08],
];
/** 뒤로 눕힌 각도 */
const LEAN = 14;
// 셰이더의 lean 과 같은 식: 허리에서 뒤로 눕힌다
const leaned = ([x, y, z], a) => new THREE.Vector3(-0.03 + (x + 0.03) * Math.cos(a) - (y - 1.05) * Math.sin(a), 1.05 + (x + 0.03) * Math.sin(a) + (y - 1.05) * Math.cos(a), z);

export function createScene(canvas, { calm = false, home }) {
  const leanBy = rad(LEAN);
  const body = BODY.map(([a, b, r]) => ({ a: leaned(a, leanBy), b: leaned(b, leanBy), r }));
  const hand = leaned([0.15, 1.712, 0.05], leanBy); // 화면 가운데에 두는 손
  const gap = leaned([0.075, 1.555, 0.10], leanBy); // 눌러 보라는 표시가 뜨는 턱 아래
  // 가입하기로 갈 때 카메라가 돌아 들어가는 머리의 가운데 (모델에서 잰 자리)
  const skull = leaned([-0.01, 1.715, 0], leanBy);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  // 폰은 화면이 커질 일이 없으니 처음부터 그만큼만 받는다
  const keepMax = touch ? keepFor(window.screen.width, window.screen.height) : 1;
  const count = Math.round(CAPACITY * keepMax);

  let dpr = 1, rough = 1;
  // 또렷한 화면에서는 선이 스스로 매끈해서 계단 지우기를 끈다 (큰 화면에서 가장 무거운 일이다)
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: (window.devicePixelRatio || 1) < 1.5, stencil: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 40);

  const vec2s = () => [0, 1, 2, 3].map(() => new THREE.Vector2());
  const vec3s = () => [0, 1, 2, 3].map(() => new THREE.Vector3());
  const u = Object.fromEntries(Object.entries({
    uTime: 3, uScale: 1, uTurn: new THREE.Vector3(), uSpin: vec2s(),
    uBodyBox: new THREE.Vector4(0, 0, 0, 1), uFromBox: new THREE.Vector4(), uToBox: new THREE.Vector4(),
    uFromAt: vec3s(), uToAt: vec3s(), uShadeAt: vec3s(), uFromBend: 0, uToBend: 0, uShadeBend: 0, uRing: 1, uRingLit: 1, uWhirl: 0,
    uMorph: 0, uSwap: 1, uEnter: 1, uFlow: 0, uHub: new THREE.Vector3(), uHubSize: 1, uBeam: 9, uPulse: 9, uTorch: 0, uDust: 0, uTextSide: 0,
    uPx: 1, uLong: new THREE.Vector2(1, 1), uLean: leanBy,
    uBodyGrain: new THREE.Vector3(...BODY_GRAIN), uFromGrain: vec3s(), uToGrain: vec3s(),
    uInk: new THREE.Texture(), uInkBox: new THREE.Vector4(0, 0, 1, 1), uInkSpan: new THREE.Vector2(0, 0), uInkTurn: new THREE.Vector2(0, 1), uInkGap: 6, uInkBleed: 0, uInkColor: new THREE.Color().setRGB(0.90, 0.10, 0.08, THREE.LinearSRGBColorSpace), uFloor: 0.86, uAspect: 1, uBodyShade: 0, uThingShade: 0,
    uShift: new THREE.Vector2(), uMouse: new THREE.Vector2(), uPulseAt: new THREE.Vector2(),
    uCore: new THREE.Vector3(0, 1.44, 0.1), uLamp: new THREE.Vector3(0, 1.5, 2), uHit: new THREE.Vector3(0, 1.5, 0), uPulseHit: new THREE.Vector3(9, 9, 9),
    uGlowAt: new THREE.Vector2(), uFlashAt: new THREE.Vector2(), uPixels: new THREE.Vector2(1, 1), uGlow: new THREE.Vector3(), uFlash: 0,
  }).map(([name, value]) => [name, { value }]));
  const material = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, transparent: true, ...more });
  const add = (object, order) => {
    object.frustumCulled = false;
    object.renderOrder = order;
    scene.add(object);
    return object;
  };

  // ---------- 맨 뒤의 빛과 떠다니는 먼지
  const glow = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material(glowVertex, glowFragment, { depthTest: false, depthWrite: false, transparent: false })), -2);
  const dustGeo = new THREE.BufferGeometry();
  {
    const seed = Float32Array.from({ length: DUST * 4 }, () => Math.random());
    const attribute = new THREE.BufferAttribute(seed, 4);
    dustGeo.setAttribute("position", attribute);
    dustGeo.setAttribute("aSeed", attribute);
  }
  const dust = add(new THREE.Points(dustGeo, material(dustVertex, dustFragment, { depthWrite: false })), 2);

  // ---------- 검은 몸: 앞의 모양이 뒤쪽 점을 가린다 (모양은 받은 다음에 끼운다)
  // 받기 전에도 자리(position)는 있어야 미리 만들어 둔 셰이더를 그대로 쓴다. 없으면 처음 그릴 때 셰이더를 새로 만드느라 한참 멈춘다
  const shade = (vertex) => {
    const blank = new THREE.BufferGeometry();
    blank.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
    blank.setAttribute("aMark", new THREE.BufferAttribute(new Float32Array(2), 2));
    return add(new THREE.Mesh(blank, material(vertex, shadeFragment, { side: THREE.DoubleSide })), 0);
  };
  const bodyShade = shade(bodyShadeVertex);
  const thingShade = shade(thingShadeVertex);

  // ---------- 홈의 큰 글자: 댄서 밖은 면(점보다 먼저), 댄서와 겹친 곳은 테두리(점 위에)
  Object.assign(bodyShade.material, { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
  const letters = [false, true].map((inside) => {
    const mesh = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material(inkVertex, inkFragment, {
      uniforms: { ...u, uInside: { value: inside ? 1 : 0 } },
      depthTest: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: inside ? THREE.EqualStencilFunc : THREE.NotEqualStencilFunc,
    })), inside ? 1.5 : 0.5);
    mesh.visible = false;
    return mesh;
  });
  let ink = null, inkAsk = 0;
  /** 다른 글자로 바꾸기: 줄로 풀려 사라지고 새 글자가 한 줄씩 그어진다. at 0 → 1 */
  const turnover = { at: 1, next: null };
  let awayNow = 0;
  const wearInk = (next) => {
    u.uInk.value.dispose();
    u.uInk.value = next.texture;
    u.uInkBleed.value = next.bleed * dpr;
    ink = next;
  };
  /** 글자와 자리를 페이지에서 받아 다시 그린다 (창 크기가 바뀔 때마다). swap: 다른 글자로 바뀌었다 */
  const readInk = (swap = false) => {
    const ask = ++inkAsk, from = home.ink;
    if (!from) { ink = null; return; }
    void drawInk(from.place(), dpr).then((next) => {
      if (ask !== inkAsk) { next.texture.dispose(); return; }
      if (swap && ink && !calm) Object.assign(turnover, { at: 0, next });
      else {
        turnover.next?.texture.dispose();
        Object.assign(turnover, { at: 1, next: null });
        wearInk(next);
      }
      from.drawn();
      dirty = true;
    }).catch(() => {});
  };

  // ---------- 점
  const geo = new THREE.BufferGeometry();
  const rnd = Float32Array.from({ length: count * 4 }, () => Math.random());
  const ring = new Float32Array(count * 3);
  /** 궤도가 쓰지 않는 자리. 사물의 점을 여기에 고르게 펴 놓아, 앞부분만 그리는 작은 화면에서는 그만큼 성기어진다 */
  const free = [];
  for (let i = 0; i < count; i++) {
    if (Math.random() >= RING_SHARE) { free.push(i); continue; }
    const lot = Math.random();
    const bell = () => Math.random() + Math.random() + Math.random() - 1.5;
    // 반은 가는 결 여러 줄, 나머지는 그 둘레의 옅은 띠, 몇 알은 궤도 밖으로 흩어진다
    const r = lot < 0.5 ? STRANDS[Math.floor(Math.random() * STRANDS.length)] + bell() * 0.012 : 1.18 + (lot < 0.82 ? 0.36 : 1.0) * Math.random() ** 1.5;
    ring.set([r, Math.random() * Math.PI * 2, bell() * (lot < 0.5 ? 0.010 : lot < 0.82 ? 0.045 : 0.24)], i * 3);
  }
  /** 짜 온 모양을 그래픽 카드에 올릴 꼴로 */
  const slots = ({ place, facing, start }) => ({ place: new THREE.BufferAttribute(place, 4, true), facing: new THREE.BufferAttribute(facing, 4, true), start: new THREE.BufferAttribute(start, 4, true) });
  const blank = slots({ place: new Uint16Array(count * 4).fill(65535), facing: new Int8Array(count * 4), start: new Uint16Array(count * 4) });
  const wearDots = (key, { place, facing, start }) => {
    geo.setAttribute(key, place);
    geo.setAttribute(`${key}N`, facing);
    geo.setAttribute(`${key}S`, start);
  };
  geo.setAttribute("position", blank.place);
  for (const key of ["aBody", "aFrom", "aTo"]) wearDots(key, blank);
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 4));
  geo.setAttribute("aRing", new THREE.BufferAttribute(ring, 3));
  // 줄을 따라 이웃한 차례 → 점 번호. 앞부분의 점만 그려도 줄에서 고르게 빠지도록 황금비로 흩어 놓는다
  const spool = Uint32Array.from(free.map((slot, rank) => [(rank * 0.6180339887) % 1, slot]).sort((a, b) => a[0] - b[0]), ([, slot]) => slot);
  const dots = add(new THREE.Points(geo, material(dotsVertex, dotsFragment, { depthWrite: false })), 1);

  const turnOf = new Float32Array(count);
  spool.forEach((slot, k) => { turnOf[slot] = k / spool.length; });
  geo.setAttribute("aLine", new THREE.BufferAttribute(turnOf, 1));

  // ---------- 모양은 화면과 따로 짜 온다
  const weaver = new Weaver();
  const jobs = new Map();
  weaver.onmessage = ({ data: { id, done, error } }) => {
    const { resolve, reject } = jobs.get(id);
    jobs.delete(id);
    if (done) resolve(done); else reject(new Error(error));
  };
  weaver.onerror = () => {
    for (const { reject } of jobs.values()) reject(new Error("모양을 짜지 못함"));
    jobs.clear();
  };
  let asked = 0;
  const weave = (what, job) => new Promise((resolve, reject) => {
    jobs.set(++asked, { resolve, reject });
    weaver.postMessage({ id: asked, what, job: { ...job, spool, count } });
  });
  /** 댄서를 미리 짤 때만 따로 쓰는 일꾼: 그동안 다음 페이지의 사물이 그 뒤에서 기다리지 않게 한다. 다 짜면 내보낸다 */
  let spare = null, gone = false; // gone: 무대를 치웠다
  const weaveApart = (what, job) => new Promise((resolve, reject) => {
    spare = new Weaver();
    const end = () => { spare?.terminate(); spare = null; };
    spare.onmessage = ({ data: { done, error } }) => { end(); if (done) resolve(done); else reject(new Error(error)); };
    spare.onerror = () => { end(); reject(new Error("모양을 짜지 못함")); };
    spare.postMessage({ id: 0, what, job: { ...job, spool, count } });
  });
  const full = (url) => new URL(url, window.location.href).href;
  const meshOf = ({ at, mark, index }) => {
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.BufferAttribute(at, 3));
    mesh.setAttribute("aMark", new THREE.BufferAttribute(mark, 2));
    mesh.setIndex(new THREE.BufferAttribute(index, 1));
    return mesh;
  };

  // ---------- 댄서
  let dancerReady = false;
  let dancerJob = null;
  const loadDancer = (apart = false) => (dancerJob ??= (async () => {
    const perPx = (homeDist * 2 * Math.tan(rad(FOV / 2)) * grow) / height;
    const done = await (apart ? weaveApart : weave)("dancer", { url: full(keepMax < 0.6 ? dancerSmallUrl : dancerUrl), cut: { grain: BODY_GRAIN, gap: GAP * perPx, step: STEP * perPx } });
    wearDots("aBody", slots(done));
    u.uBodyBox.value.set(...done.box);
    bodyShade.geometry.dispose();
    bodyShade.geometry = meshOf(done.mesh);
    crowd.x = done.crowd;
    trim();
    dancerReady = true;
    dirty = true;
  })().catch((error) => { dancerJob = null; throw error; }));

  // ---------- 페이지의 사물
  const things = {};
  /** 사물의 조각들을 받아 제자리에 놓는다 (한 번만). 조각마다 화면에서 같은 간격이 되게 썬다 */
  const build = async (name) => {
    const { parts, bend = false, dense = 1, size: large, phone } = THINGS[name];
    const spots = vec3s(), grains = vec3s();
    const perPx = (2 * 3.4 * Math.tan(rad((portrait ? 58 : 42) / 2)) * grow) / height / (large * (name.startsWith("act") ? actScale() : portrait ? phone : 1));
    const job = parts.map(({ url, at = [0, 0, 0], turn = [0, 0, 0], size = 1, grain = [0, 1, 0], wire, cord }, i) => {
      const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn.map(rad), "YXZ"));
      spots[i].set(...at);
      grains[i].set(...(grain ?? [0, 1, 0])).normalize().applyQuaternion(spin);
      const step = (STEP * perPx) / size;
      return {
        url: full(url), size, matrix: new THREE.Matrix4().compose(spots[i], spin, new THREE.Vector3(size, size, size)).elements,
        cut: bend ? { step: (step * 0.5) / dense, wide: step * 0.75, rows: portrait ? 1 : 2 } : { gap: (GAP * perPx) / size, step, grain, wire, cord }, // 좁은 화면의 로고는 뒤 테두리를 한 줄만
      };
    });
    const done = await weave("thing", { parts: job, bend, clear: CLEAR, turn: THINGS[name].turn });
    return { name, crowd: done.crowd / dense, ...slots(done), box: new THREE.Vector4(...done.box), mesh: meshOf(done.mesh), spots, grains, reach: done.reach, bend: bend ? 1 : 0 };
  };
  const fetchThing = (name) => (things[name] ??= build(name).catch((error) => { delete things[name]; throw error; })); // 못 받았으면 다음에 다시
  /** 주요 활동의 칸에 놓이는 배율 */
  const actScale = () => {
    const box = home.act?.box();
    return box ? actSize(box) / (height * pageSpot(portrait).unit) : 0.8;
  };

  let current = null, wanted = null, held = 0, sizeNow = 1, ringNow = 1;
  const turnNow = new THREE.Vector3(), turnTo = new THREE.Vector3();
  const wearShade = (t) => {
    thingShade.geometry = t.mesh;
    u.uShadeAt.value = t.spots;
    u.uShadeBend.value = t.bend;
  };
  /** 사물을 띄운다. morph 면 지금 사물의 점이 풀려 다음 사물로 모인다 */
  const showThing = async (name, morph) => {
    wanted = name;
    const next = await fetchThing(name).catch((error) => {
      if (wanted === name && view !== "home") wanted = current?.name ?? null; // 떠 있던 사물이라도 제자리로 간다
      throw error;
    });
    if (wanted !== name || current === next) return;
    const was = current ?? next;
    wearDots("aFrom", was);
    wearDots("aTo", next);
    u.uFromBox.value.copy(was.box); u.uToBox.value.copy(next.box);
    u.uFromAt.value = was.spots; u.uToAt.value = next.spots;
    u.uFromGrain.value = was.grains; u.uToGrain.value = next.grains;
    u.uFromBend.value = was.bend; u.uToBend.value = next.bend;
    turnTo.set(...THINGS[name].turn.map(rad));
    if (morph && current && !calm) {
      u.uSwap.value = 0;
      whirl.speed = Math.max(whirl.speed, 1.5); // 궤도도 같이 한 번 휙 돈다
    } else {
      u.uSwap.value = 1;
      turnNow.copy(turnTo);
      sizeNow = THINGS[name].size;
      ringNow = THINGS[name].ring || 1;
      u.uRingLit.value = THINGS[name].ring === 0 ? 0 : 1;
      wearShade(next);
    }
    current = next;
    crowd.y = Math.max(was.crowd, next.crowd);
    trim();
    held = 0;
    dirty = true;
  };

  // ---------- 화면 크기
  let portrait = false, dirty = true, homeDist = 2.1, homeY = 1.45, homeH = 0.7, width = 1, height = 1, sizedAs = "";
  let quality = 1;
  /** 결의 굵기와 간격: 큰 모니터에서는 조금 크게, 모양이 작은 손 화면에서는 잘게 */
  let grow = 1;
/** 있어야 할 점보다 놓을 자리가 모자란 정도: 댄서 · 지금 사물 */
  const crowd = new THREE.Vector2(1, 1);
  const trim = () => {
    const share = Math.min(1, (keepFor(width, height) * quality) / keepMax);
    geo.setDrawRange(0, Math.round(count * share));
    u.uLong.value.copy(crowd).divideScalar(share).clamp(SHORTEST, LONGEST); // 덜 그리면 그만큼 길게 그려 끊긴 데를 메운다
  };
  const resize = () => {
    width = canvas.clientWidth || window.innerWidth || 1; // 숨어 있는 동안에도 사물을 짤 수 있게
    height = canvas.clientHeight || window.innerHeight || 1;
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(MAX_PIXELS / (width * height)))) * rough;
    // 크기가 그대로면 캔버스를 건드리지 않는다: 같은 크기라도 다시 정하면 그림판을 새로 잡느라 한 장이 늦다 (페이지가 바뀌는 때)
    const sized = `${width}:${height}:${dpr}`;
    if (sized !== sizedAs) {
      sizedAs = sized;
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      renderer.getDrawingBufferSize(u.uPixels.value);
    }
    camera.aspect = width / height;
    portrait = width < height;
    u.uAspect.value = camera.aspect;
    grow = portrait ? Math.min(0.8, Math.max(0.6, width / 620)) : Math.min(1.6, Math.max(0.85, Math.sqrt(height / 860)));
    u.uPx.value = dpr * grow;
    u.uInkGap.value = GAP * u.uPx.value;
    trim();
    dustGeo.setDrawRange(0, Math.round(DUST * keepFor(width, height)));
    // 화면에 담는 높이(m). 가로: 얼굴과 손이 가운데 오게 바짝. 세로: 사람은 위쪽, 글은 그 아래
    const viewH = portrait ? Math.max(1.02, 0.60 / camera.aspect) : Math.max(0.62, 0.98 / camera.aspect);
    homeDist = viewH / (2 * Math.tan(rad(FOV / 2)));
    homeH = viewH;
    homeY = (portrait ? 2.11 : 1.875) - viewH / 2;
    u.uFloor.value = portrait ? 0.72 : 0.86;
    readInk();
    dirty = true;
  };

  // ---------- 마우스 · 손가락: 조명
  const mouse = { x: 0, y: 0, in: 0 }, lamp = { x: 0, y: 0 }, look = { x: 0, y: 0 };
  const toNdc = (x, y) => [(x / width) * 2 - 1, 1 - (y / height) * 2];
  const aimRay = new THREE.Ray();
  const rayAt = (x, y) => {
    aimRay.origin.copy(camera.position);
    aimRay.direction.set(x - u.uShift.value.x, y - u.uShift.value.y, 0.5).unproject(camera).sub(camera.position).normalize();
    return aimRay;
  };
  /** 화면의 한 점이 몸 앞면(z = 0.1 면)의 어디인지 */
  const onPlane = (x, y, out) => {
    const { origin, direction } = rayAt(x, y);
    const k = Math.abs(direction.z) < 1e-4 ? 0 : (0.1 - origin.z) / direction.z;
    return out.copy(direction).multiplyScalar(k).add(origin);
  };
  const onMove = (e) => {
    const [x, y] = toNdc(e.clientX, e.clientY);
    if (!mouse.in && u.uTorch.value < 0.05) Object.assign(lamp, { x, y });
    Object.assign(mouse, { x, y, in: 1 });
  };
  const onUp = (e) => { if (e.pointerType !== "mouse") mouse.in = 0; };
  const onLeave = () => { mouse.in = 0; };
  window.addEventListener("resize", resize);
  let stopTilt = () => {};
  if (!calm) {
    stopTilt = watchTilt();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.documentElement.addEventListener("pointerleave", onLeave);
  }
  resize();

  // ---------- 진행
  /** 지금 보여 주는 곳: null · "home" · 사물 이름 */
  let view = null;
  /** 댄서(0) → 페이지(1). 중간에 되돌려도 그 자리에서 이어진다 */
  const trip = { t: 0, to: 0, speed: 1 };
  /** 댄서 속으로 들어가 닿을 사물의 이름. 들어가는 중이 아니면 null */
  let diving = null;
  const whirl = { speed: 0 };
  const spins = [0, 1, 2, 3].map(() => ({ a: 0, v: 0, to: 0, h: 0, hv: 0 }));
  let enterSpeed = 1, clock = 3, sinceBurst = 0, raf = 0, last = 0, blankDrawn = false;
  /** 밀린 시간 · 한 장에 걸리는 시간(초)과 처음 줄일 때의 값 · 줄여도 소용없는 기기인지 */
  let slowFor = 0, pace = 0.016, paceWas = 0, capped = false;
  let hold = 0;
  /** 주요 활동의 사물이 떠 있는 중 · 페이지의 사물이 풀려 홈의 선으로 돌아가는 중 */
  let acting = false, leaving = false;
  /** 다른 페이지에서 홈으로, 다이브를 거꾸로 되감아 돌아왔다: 댄서는 결이 감겨 다 된 채로 서고, 큰 글자부터 이어진다 */
  let returned = false;
  /** 되감기를 기다리는 중: 사물이 아직 그려지거나 다른 사물로 바뀌는 중이라, 다 된 뒤에 되감는다 (그동안 세 배로 서두른다) */
  let pending = false;
  /** 사물을 띄운 채 홈에 막 들어왔다. 어디로 들어왔는지 알 때까지 남은 시간(초) */
  let homing = 0;
  /** 사물이 놓인 자리: 화면 좌표 x · y, 배율 size, 궤도의 배율 ring, 도는 홈의 배율 hub. was 에서 옮겨 가는 중이면 moved < 1 */
  const spot = { x: 0, y: 0, size: 1, ring: 1, hub: 1 };
  let was = { ...spot }, moved = 1;
  const moveFromHere = () => { was = { ...spot }; moved = calm ? 1 : 0; };
  const actBox = (coming = false) => {
    if (view !== "home" || home.near || (trip.to === 1 && !acting && !coming)) return null;
    const box = home.act?.box();
    return box && box.height > 0 && box.bottom > 0 && box.top < height ? box : null;
  };
  const findSpot = () => {
    let to;
    const box = acting ? home.act?.box() : null;
    if (box) {
      const size = actScale();
      to = { x: ((box.left + box.width / 2) / width) * 2 - 1, y: 1 - ((box.top + box.height / 2) / height) * 2, size, ring: size, hub: size };
    } else if (acting) return; // 홈이 막 치워졌다. 마지막 자리에 둔다
    else {
      const { x, y } = pageSpot(portrait);
      to = { x, y, size: portrait ? ((current && THINGS[current.name].phone) ?? 0.8) : 1, ring: portrait ? 0.66 : 1, hub: 1 };
    }
    const k = inOut(moved);
    for (const key in to) spot[key] = mix(was[key], to[key], k);
  };
  const aim = new THREE.Vector3(), eye = new THREE.Vector3(), probe = new THREE.Vector3();
  const far = new THREE.Vector3();

  /**
   * 댄서 → 페이지의 카메라 (t 0~1). 홈의 카메라(eye · aim)에서 떠나 한 줄로 간다:
   * 머리를 가운데 두고 팔이 없는 등 쪽으로 돌며 다가가 뒤통수 바로 뒤에 닿고(BEHIND), 멈추지 않고 뒤통수로 들어가 머리를 지나(INSIDE),
   * 풀린 결이 도는 한가운데(uHub, draw 에서 먼저 정한다)를 눈으로 따라가 페이지의 카메라에 닿는다.
   * 자리 · 보는 곳 · 화각이 다 glide 라 속도가 끊기지 않는다
   */
  const travel = (t) => {
    const near = NEAR[portrait ? 1 : 0];
    // 홈의 카메라를 머리 가운데를 지나는 세로축의 원통 좌표로 본다: 도는 각(0 이면 보는 사람 쪽, -90도면 등 뒤) · 축에서 떨어진 거리 · 높이
    const yaw0 = Math.atan2(eye.x - skull.x, eye.z - skull.z), reach0 = Math.hypot(eye.x - skull.x, eye.z - skull.z);
    const yaw = glide([[0, yaw0], [BEHIND, -Math.PI / 2]], t);
    const reach = glide([[0, reach0], [BEHIND, near], [INSIDE, 0], [1, skull.x - PAGE_EYE.x]], t); // 머리를 지나면 음수: 머리 앞쪽
    const y = glide([[0, eye.y], [BEHIND, skull.y + 0.03], [INSIDE, skull.y], [1, PAGE_EYE.y]], t);
    eye.set(skull.x + reach * Math.sin(yaw), y, skull.z + reach * Math.cos(yaw));
    // 보는 곳: 홈에서 보던 데 → 머리 가운데 → 풀린 결이 도는 한가운데 → 페이지에서 보는 데 (등 뒤에서는 다 거의 한 방향이라 이어서 바꾼다)
    far.set(6, 1.02 + look.y * 0.08, look.x * 0.22);
    aim
      .lerp(skull, glide([[0, 0], [BEHIND - 0.04, 1]], t))
      .lerp(u.uHub.value, glide([[BEHIND - 0.04, 0], [DIVE_TURN, 1]], t))
      .lerp(far, glide([[DIVE_TURN, 0], [1, 1]], t));
    camera.fov = glide([[0, FOV], [BEHIND, FOV * 0.92], [1, portrait ? 58 : 42]], t);
  };

  const draw = () => {
    const t = trip.t;
    findSpot();
    // 가입하기: 카메라가 댄서를 돌아 뒤통수로 들어가는 동안 머리부터 결이 풀리고, 풀린 결이 날아가 도는 데를 따라가면 다음 화면의 사물이 그려진다 (travel)
    // dive: 화면에서의 자리 · 빛 같은 것이 페이지 쪽으로 옮겨 간 정도. 머리를 지난 뒤에 옮겨 간다
    const dive = glide([[0.45, 0], [1, 1]], t);
    const flow = view === "home" ? home.flow : FLOW_SECONDS;

    // 머리부터 발끝까지 풀리는 앞부분(UNRAVELED 까지)은 조금 천천히 (처음일수록 살짝 느리게), 그 뒤 결이 날아가 사물이 되는 데는 제 빠르기로
    const drawn = view === "home" && returned ? FLOW_SECONDS : flow; // 댄서가 그려진 정도. 되감아 왔으면 다 됐다
    u.uFlow.value = drawn;
    u.uMorph.value = t < DIVE_TURN ? UNRAVELED * span(t, DIVE_UNRAVEL, DIVE_TURN) ** 1.1 : mix(UNRAVELED, 1, span(t, DIVE_TURN, 1));
    // 가림 몸은 풀리는 만큼 걷힌다. 남아 있으면 들어가는 카메라 앞을 까맣게 막는다 (돌아올 때 몸이 줄에서 벌어지는 동안에는 벌어지는 결을 가리지 않게 다 벌어진 뒤에 선다)
    u.uBodyShade.value = dancerReady ? span(drawn, 1.05, 1.75) * (1 - span(t, DIVE_UNRAVEL, BEHIND + 0.06)) : 0;
    // 결이 도는 한가운데: 사물의 가운데. 홈에서 들어갈 때는 머리 앞(카메라가 머리를 지나 나가는 쪽)에서 그 자리까지 먼저 날아간다.
    // 머리 바로 옆이면 머리 속을 지나는 카메라에 너무 붙어 안 보이므로, 그때 카메라에서 HUB_AHEAD 만큼 앞에 둔다
    const fly = inOut(span(u.uMorph.value, 0.22, 0.7));
    u.uHub.value.set(mix(skull.x + HUB_AHEAD[portrait ? 1 : 0], 4.6, fly), mix(skull.y - 0.035, 1.14, fly), 0);
    // 머리 앞에서는 작게 돌아 카메라 안에 들고, 사물 자리로 가면서 제 크기로 커진다
    u.uHubSize.value = spot.hub * mix(0.45, 1, fly);
    const swap = u.uSwap.value;
    const solid = current ? span(t, 0.86, 1) * span(u.uEnter.value, 0.75, 1) * Math.max(1 - span(swap, 0, 0.12), span(swap, 0.84, 1)) : 0;
    u.uThingShade.value = solid;
    if (current && swap > 0.5) wearShade(current);
    const config = current ? THINGS[current.name] : null;
    const sway = config ? rad(config.sway) * Math.sin(clock * 0.45) : 0;
    u.uTurn.value.set(turnNow.x + sway + look.x * 0.45, turnNow.y - look.y * 0.25, turnNow.z);
    u.uScale.value = sizeNow * spot.size;
    u.uRing.value = ringNow * spot.ring;
    bodyShade.visible = u.uBodyShade.value > 0;
    thingShade.visible = solid > 0;
    // 글자는 댄서가 다 그려질 무렵 왼쪽부터 적히고, 떠날 때 같은 쪽으로 지워진다
    // 첫 화면에서 내려가면 바꿀 때처럼 줄로 풀려 사라진다
    u.uInkTurn.value.set(Math.max(turnover.next ? span(turnover.at, 0, TURN_AWAY) : 0, inOut(awayNow)), turnover.next ? 1 : span(turnover.at, TURN_AWAY, 1));
    u.uInkSpan.value.set(1.12 * span(t, 0, 0.2), ink && view !== null ? 1.12 * inOut(span(flow, 0.95, 1.85)) : 0);
    for (const mesh of letters) mesh.visible = Boolean(ink) && u.uInkSpan.value.y > u.uInkSpan.value.x && (view === "home" || t < 0.2) && u.uInkTurn.value.x < 1;
    if (ink) {
      const [x, y, w, h] = ink.box;
      u.uInkBox.value.set(x, height - home.top - y - h, w, h).multiplyScalar(dpr);
    }
    dots.visible = view !== "home" || t > 0 || drawn > 0;

    // 옆모습에서 시작해, 멈춰 있는 동안 내리는 만큼 얼굴 쪽으로 조금 돌아온다. 기울이지 않는다
    const yaw = rad(-7 + 19 * hold) + look.x * rad(7), pitch = rad(-2) - look.y * rad(2), dist = homeDist * (1 - 0.04 * hold);
    // 처음 그려질 때는 선이 흘러나오는 점에서 시작해 흐름을 따라 내려온다 (다 그려지면 제자리). 다른 페이지에서 돌아오면 카메라는 제자리에 있다
    const crane = home.entry !== "back";
    const rise = crane ? CRANE * homeH : 0, aimX = hand.x - (portrait ? 0.055 : 0.075);
    aim.set(aimX, homeY + rise * (1 - craneDown(clamp01(flow / (FLOW_SECONDS * CRANE_SPAN)))), 0);
    eye.set(aim.x + Math.sin(yaw) * Math.cos(pitch) * dist, aim.y + Math.sin(pitch) * dist, aim.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.fov = FOV;
    if (t > 0) travel(t);
    camera.updateProjectionMatrix();
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateMatrixWorld();

    // 세로 화면의 사물은 글과 같이 스크롤된다. 가로 화면에서는 제자리에 있고 바닥글이 덮는다
    const scrolled = portrait && view !== "home" && trip.to === 1 ? (window.scrollY / height) * 2 * dive : 0;
    const homeUp = (-2 * home.top) / height; // 홈에서는 가입 안내 칸을 따라 오르내린다
    u.uShift.value.set(mix(0, spot.x, dive), mix(homeUp, spot.y, dive) + scrolled);
    // 선이 흘러나오는 점: 처음에는 화면 한가운데 위, 사물이 없던 페이지에서 돌아오면 화면 위끝 바로 위
    if (flow < FLOW_SECONDS) u.uCore.value.set(aimX, homeY + (crane ? rise : homeH * 0.62), 0.1);
    u.uMouse.value.set(lamp.x, lamp.y);
    onPlane(lamp.x, lamp.y, u.uHit.value);
    u.uLamp.value.copy(camera.position).sub(u.uHit.value).normalize().multiplyScalar(0.34).add(u.uHit.value);

    // 등 뒤의 붉은 빛: 댄서(사물)가 선 뒤쪽에서 아주 천천히 숨 쉰다
    const breath = 0.86 + 0.14 * Math.sin(clock * 0.55);
    const lit = view === "home" && t === 0 ? span(drawn, 0.5, 1.7) : span(u.uEnter.value, 0.1, 0.9) * (acting ? 0.75 : 1);
    u.uGlowAt.value.set(mix(portrait ? -0.25 : -0.12, spot.x, dive), mix((portrait ? 0.3 : 0.12) + homeUp, spot.y, dive) + scrolled);
    u.uGlow.value.set(0.17 * breath * lit, mix(1.5, portrait ? 1.7 : 1.05, dive) / Math.min(1, spot.ring / (portrait ? 0.66 : 1)), mix(1.15, 1.3, dive));
    probe.copy(u.uCore.value).project(camera); // 흘러나오는 점이 잠깐 달아오른다 (예전의 마름모처럼)
    u.uFlashAt.value.set(probe.x + u.uShift.value.x, probe.y + u.uShift.value.y);
    u.uFlash.value = view === "home" && t === 0 && !returned ? 0.5 * Math.sin(Math.PI * clamp01((flow * 1.1) / FLOW_SECONDS)) : 0;
    u.uTextSide.value = portrait || acting ? 0 : dive;
    dust.visible = !acting && !leaving && homing <= 0;
    renderer.render(scene, camera);
  };

  const step = (gap) => {
    const dt = Math.min(0.05, gap);
    const real = Math.min(0.25, gap); // 느린 기기에서도 글자와 같은 시간에 끝나게
    clock += dt;
    u.uTime.value = clock;
    if (trip.t !== trip.to) {
      // 한 장만 튀게 늦으면(페이지가 바뀌는 때 등) 그만큼 건너뛰지 않고 조금만 간다: 카메라가 덜컥 넘어가지 않는다. 늘 느린 기기는 제 빠르기로 간다
      const move = Math.min(real, Math.max(0.034, pace * 2)) * trip.speed;
      trip.t = trip.to > trip.t ? Math.min(trip.to, trip.t + move) : Math.max(trip.to, trip.t - move);
    }
    u.uPulse.value = Math.min(9, u.uPulse.value + dt);
    turnover.at = Math.min(1, turnover.at + real / TURN_SECONDS);
    const awayTo = view === "home" && home.away ? 1 : 0;
    if (awayNow !== awayTo) {
      awayNow = calm ? awayTo : awayTo > awayNow ? Math.min(1, awayNow + real / AWAY_SECONDS) : Math.max(0, awayNow - real / AWAY_SECONDS);
      dirty = true;
    }
    if (turnover.next && turnover.at >= TURN_AWAY) {
      wearInk(turnover.next);
      turnover.next = null;
    }
    // 되감기를 기다리는 동안은 세 배로 서두르되, 페이지가 바뀌며 한 장이 길게 늦어도 한 번에 넘어가지 않게 dt(0.05 초까지)로 센다
    u.uSwap.value = Math.min(1, u.uSwap.value + (pending ? dt * 3 : real) / SWAP_SECONDS);
    whirl.speed *= Math.exp(-dt * 1.6);
    u.uWhirl.value += whirl.speed * dt;
    for (const [i, s] of spins.entries()) {
      s.v += ((s.to - s.a) * 15 - s.v * 5.4) * dt;
      s.a += s.v * dt;
      s.hv += (-s.h * 70 - s.hv * 9) * dt;
      s.h += s.hv * dt;
      if (s.to && Math.abs(s.to - s.a) < 0.002 && Math.abs(s.v) < 0.02) { s.a -= s.to; s.to = 0; }
      u.uSpin.value[i].set(s.a, s.h);
    }
    if (!current || current.name === wanted) moved = Math.min(1, moved + real / SWAP_SECONDS); // 다음 사물을 받는 동안은 그 자리에 있다
    if (current) {
      const { next, size, ring = 1 } = THINGS[current.name];
      // 로고 두 장은 번갈아 나온다 (홈으로 되감는 동안에는 바꾸지 않는다)
      if (next && view !== "home" && trip.t === 1 && u.uEnter.value === 1 && u.uSwap.value === 1 && wanted === current.name && !spins[0].to) {
        held += real;
        if (held > HOLD_SECONDS) showThing(next, true).catch(() => { held = -60; });
      }
      const k = 1 - Math.exp(-dt * 3.5);
      turnNow.lerp(turnTo, k);
      sizeNow += (size - sizeNow) * k;
      ringNow += ((ring || ringNow) - ringNow) * k;
      u.uRingLit.value += ((ring === 0 ? 0 : 1) - u.uRingLit.value) * k;
      if (leaving) {
        u.uEnter.value -= real / LEAVE_SECONDS;
        if (u.uEnter.value <= 0.1) { leaving = false; trip.t = trip.to = 0; }
      } else if (pending) u.uEnter.value = Math.min(1, u.uEnter.value + dt * 3 * enterSpeed);
      else if (acting && relay.loose > 0) u.uEnter.value = Math.max(u.uEnter.value - real / 0.25, Math.min(1 - relay.loose, u.uEnter.value + real * enterSpeed));
      else if (current.name === wanted && relay.gather >= GATHERED) u.uEnter.value = Math.min(1, u.uEnter.value + real * enterSpeed);
    }
    if (pending && (!current || (u.uSwap.value >= 1 && u.uEnter.value >= 1))) { // 사물이 다 됐다. 이제 되감는다
      pending = false;
      trip.to = 0;
      trip.speed = 1 / RETURN_SECONDS;
      whirl.speed = 1.2;
    }
    // 다 모인 뒤로 8초에 한 번, 빛 한 줄기가 등에서 얼굴 쪽으로 지나간다
    sinceBurst = view === "home" && home.flow >= FLOW_SECONDS ? sinceBurst + dt : 0;
    const cycle = (sinceBurst - 0.2) % 8;
    u.uBeam.value = sinceBurst > 0.2 ? -0.75 + cycle * 0.85 : 9;
    u.uDust.value += (1 - u.uDust.value) * (1 - Math.exp(-dt * 2.2));
    hold += (home.hold - hold) * (1 - Math.exp(-dt * 6));
    const kl = 1 - Math.exp(-dt * 3), km = 1 - Math.exp(-dt * 9);
    // 손가락이 닿아 있지 않으면 기울임이 조명과 시점을 끈다. 조명은 그림이 있는 위쪽을 비춘다
    const led = !mouse.in && tilt.on, high = portrait ? 0.42 : 0;
    look.x += ((led ? tilt.x * 2.2 : mouse.x * mouse.in) - look.x) * kl;
    look.y += ((led ? tilt.y * 2.2 : mouse.y * mouse.in) - look.y) * kl;
    lamp.x += ((led ? tilt.x * 0.85 : mouse.x) - lamp.x) * km;
    lamp.y += ((led ? high + tilt.y * 0.55 : mouse.y) - lamp.y) * km;
    const torchOn = view === "home" && trip.to === 0 ? span(returned ? FLOW_SECONDS : home.flow, 1.5, FLOW_SECONDS) : 1;
    u.uTorch.value += ((led ? 0.85 : mouse.in) * torchOn - u.uTorch.value) * (1 - Math.exp(-dt * 5));
  };

  /** 지금 화면에 보일 것이 있는지 */
  const onStage = () => {
    if (view === null) return false;
    if (view === "home") return trip.t > 0 || home.near;
    return true;
  };
  /** 배경의 선에게 지금 사정을 알린다 (relay) */
  const tell = () => {
    const thing = acting || (view !== "home" && view !== null);
    relay.taken = thing && (trip.t < 1 || (Boolean(current) && u.uEnter.value > 0.04));
    relay.hold = homing > 0;
    relay.busy = leaving && u.uEnter.value > 0.4;
  };
  /** 주요 활동이 화면에 들어오고 나가는 것과, 고른 활동이 바뀌는 것을 따라간다 */
  const watchAct = (gap) => {
    if (homing > 0) {
      homing -= gap;
      if (homing > 0 && !actBox(true)) return; // 주요 활동으로 바로 들어오면 스크롤이 옮겨진 뒤에야 칸이 보인다
      homing = 0;
      acting = trip.t === 1 && Boolean(actBox(true));
      leaving = !acting;
      if (acting) {
        moveFromHere();
        showThing(home.act.name, true).catch(() => { moved = 1; });
      }
    }
    const near = !leaving && Boolean(actBox());
    if (near !== acting && view === "home" && !leaving) {
      acting = near;
      trip.t = trip.to = near ? 1 : 0;
      moved = 1;
      u.uEnter.value = calm ? 1 : 0;
      enterSpeed = 1 / 1.2;
      dirty = true;
      if (near) {
        whirl.speed = 0.9;
        showThing(home.act.name, false).catch(() => {});
      }
    } else if (near && home.act.name !== wanted) showThing(home.act.name, u.uEnter.value > 0.6).catch(() => {});
    tell();
  };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const gap = last ? (now - last) / 1000 : 0.016;
    last = now;
    watchAct(gap);
    if (!built) return;
    if (!onStage()) {
      if (!blankDrawn) { renderer.clear(); blankDrawn = true; u.uDust.value = 0; }
      return;
    }
    if (calm) {
      if (homeMoved()) dirty = true;
      if (!dirty && !blankDrawn) return;
    } else {
      step(gap);
      // 화면이 계속 밀리면 점을 덜 그리고 조금 거칠게 그린다 (세 번까지)
      if (gap < 0.2) pace += (gap - pace) * 0.06;
      if (gap > 0.024 && gap < 0.2) slowFor += gap; else slowFor = Math.max(0, slowFor - gap * 2);
      if (slowFor > 1.2 && quality > 0.5 && !capped) {
        slowFor = 0;
        if (quality === 1) paceWas = pace;
        capped = quality < 0.6 && pace > paceWas * 0.85; // 두 번 줄여도 그대로면 그리기 탓이 아니다 (저전력 모드는 1초에 30장). 되돌린다
        quality = capped ? 1 : quality * 0.75;
        if (capped) rough = 1; else if (dpr > 1) rough *= 0.8;
        resize();
      }
    }
    dirty = false;
    blankDrawn = false;
    draw();
  };
  // 셰이더는 화면과 따로 만들어지게 맡기고, 다 되면 그리기 시작한다
  let built = false;
  const building = renderer.compileAsync(scene, camera).catch(() => {}).then(() => { built = true; dirty = true; });
  /** 처음 그릴 때 그래픽 카드가 준비하느라 멈추는 것을, 무대가 비어 있는 동안 한 점 크기로 미리 치러 둔다 */
  let primed = false;
  const prime = (t) => {
    if (primed || !built || onStage() || current) return;
    primed = true;
    wearDots("aFrom", t);
    wearDots("aTo", t);
    wearShade(t);
    const meshes = [glow, dust, dots, bodyShade, thingShade], was = meshes.map((mesh) => mesh.visible);
    for (const mesh of meshes) mesh.visible = true;
    renderer.setViewport(0, 0, 1, 1);
    renderer.render(scene, camera);
    renderer.setViewport(0, 0, width, height);
    renderer.clear();
    meshes.forEach((mesh, n) => { mesh.visible = was[n]; });
  };
  let seenShift = null;
  const homeMoved = () => {
    const key = `${home.top}:${window.scrollY}:${home.act?.name}`;
    const moved = key !== seenShift;
    seenShift = key;
    return moved;
  };
  raf = requestAnimationFrame(loop);

  const still = () => {
    u.uSwap.value = 1;
    u.uEnter.value = 1;
    u.uDust.value = 1;
    trip.t = trip.to;
  };

  return {
    loadDancer: () => loadDancer().then(() => { void fetchThing("join").catch(() => {}); }),
    get dancerReady() { return dancerReady; },
    /** 셰이더가 다 만들어져 그릴 수 있는지. 그 전에는 화면이 비어 있다 */
    get built() { return built; },
    whenBuilt: () => building,
    /** 다른 페이지에서 홈으로 돌아와 그 페이지의 사물이 아직 풀리는 중인지. 그동안 댄서는 기다렸다가 그린다 */
    get settling() { return view === "home" && (leaving || homing > 0 || (returned && trip.t > 0)); },
    /** 다이브를 거꾸로 되감아 돌아왔는지. 그러면 댄서는 다 그려져 있고 큰 글자부터 적힌다 */
    get returned() { return view === "home" && returned; },
    /** 페이지가 바뀜. 이미 다른 사물이 떠 있으면 그 점이 다음 사물이 되고, 아니면 흩어진 점이 모인다 */
    setView(name, toAct = false) {
      const was = view;
      view = name;
      last = 0;
      if (was === null) { // 쉬고 있었다
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
      const coming = name !== null && diving === name; // 댄서를 지나 들어오는 중이거나 벌써 다 들어왔다. 하던 대로 둔다
      if (!coming) diving = null;
      if (name === null) { // 무대가 없는 페이지에서는 쉰다
        cancelAnimationFrame(raf);
        if (built) renderer.clear();
        blankDrawn = true;
        u.uDust.value = 0;
        return;
      }
      resize(); // 숨어 있던 동안 창 크기가 바뀌었을 수 있다
      if (name === "home") {
        // 사물이 떠 있었으면 선으로 풀린다. 다 풀린 뒤에 첫 화면의 댄서가 그려진다 (settling)
        // 주요 활동으로 들어왔으면(toAct) 나갈 때와 똑같이 그 활동의 사물로 이어진다 (watchAct)
        const shown = !calm && was !== null && was !== "home" && trip.t === 1 && u.uEnter.value > 0.6 && Boolean(current);
        const fromPage = !calm && was !== null && was !== "home" && !toAct && dancerReady;
        // 댄서에서 페이지로 들어가던 중(다이브)이었으면 그 자리에서 거꾸로 돌아 나온다. 아직 떠나지도 않았으면 댄서는 그대로 서 있다
        const midDive = fromPage && trip.to === 1 && trip.t > 0 && trip.t < 1;
        const stood = fromPage && trip.to === 0 && trip.t === 0;
        homing = shown && toAct ? 0.8 : 0;
        if (!shown && !midDive) trip.t = trip.to = 0;
        acting = false;
        wanted = current?.name ?? null; // 받고 있던 다음 사물은 홈에서 펼치지 않는다
        // 댄서를 받아 두었으면 가입하기 다이브를 거꾸로 되감는다: 사물이 풀려 머리 앞을 돌고, 카메라가 머리를 지나 제자리로 나오는 동안 결이 댄서로 감긴다
        // 사물이 아직 그려지거나 다른 사물로 바뀌는 중이면 그게 다 된 뒤에 되감는다 (pending, step)
        // 아직 못 받았으면 사물이 선으로 풀리고, 다 풀린 뒤에 첫 화면처럼 위에서 흘러내려 그려진다 (settling)
        returned = (shown && fromPage) || midDive || stood;
        pending = returned && trip.t === 1;
        leaving = shown && !toAct && !returned;
        if (shown && !returned) u.uSwap.value = 1;
        if (midDive) {
          trip.to = 0;
          trip.speed = 1 / RETURN_SECONDS;
        }
        dirty = true;
        hold = home.hold;
        if (calm) u.uDust.value = 1;
        tell();
        return;
      }
      // 홈으로 되감아 돌아오던 중이거나 막 돌아왔으면, 카메라가 튀지 않게 그 자리에서 다시 들어간다. 되감기를 기다리던 중이면 사물이 그대로 떠 있다
      const rewinding = was === "home" && returned && !pending && trip.to === 0 && (trip.t > 0 || home.flow < FLOW_SECONDS * 0.6);
      const waited = was === "home" && pending;
      leaving = false;
      returned = false;
      pending = false;
      homing = 0;
      // 댄서가 화면 한가운데쯤에 있을 때만 (첫 화면이라 위로 밀려 올라가 있을 수 있다)
      const dancing = was === "home" && trip.to === 0 && !calm && dancerReady && home.near && Math.abs(home.top) < height * 0.5 && home.flow > FLOW_SECONDS * 0.6;
      if (dancing || rewinding) { // 댄서를 보다가 메뉴로 옮겨도 댄서의 결이 이어진다
        this.dive(name, rewinding ? RETURN_SECONDS : 1.8); // 머리로 다가가 풀리는 길은 가입하기와 같다. 페이지는 벌써 바뀌어 있어 조금 짧게
        tell();
        return;
      }
      const shown = acting && u.uEnter.value > 0.6; // 주요 활동의 사물이 떠 있으면 그 사물에서 이어진다
      if (shown) moveFromHere();
      acting = false;
      const there = shown || (was !== null && (was !== "home" || waited) && trip.t === 1 && u.uEnter.value > 0.6);
      if (!coming) showThing(name, there).catch(() => {});
      setTimeout(() => { void fetchThing("actChallenge").catch(() => {}); }, 2400); // 주요 활동으로 바로 옮겨 가도 끊기지 않게
      // 홈으로 돌아가면 사물이 풀린 자리에서 곧바로 댄서의 선이 흘러나오게, 댄서도 미리 짜 둔다
      setTimeout(() => {
        if (gone || dancerJob || navigator.connection?.saveData) return;
        const run = () => { if (!gone) void loadDancer(true).catch(() => {}); };
        if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 2000 }); else run();
      }, 3200);
      if (THINGS[name].next) setTimeout(() => { void fetchThing(THINGS[name].next).catch(() => {}); }, 1800);
      if (coming || there) { tell(); return; }
      trip.t = trip.to = 1;
      moved = 1;
      if (was === null || was === "home") u.uEnter.value = 0;
      whirl.speed = 0.9;
      enterSpeed = 1 / 1.2;
      if (calm) still();
      tell();
    },
    /** 댄서 → 페이지. 주소를 바꾸기 전에 미리 움직이기 시작한다 */
    dive(name, seconds) {
      diving = name;
      // 사물을 아직 못 받았으면 댄서는 그대로 서서 기다린다. 먼저 떠나면 다른 사물로 풀린다
      const go = () => {
        if (diving !== name) return;
        u.uEnter.value = 1;
        trip.to = 1;
        trip.speed = 1 / seconds;
        whirl.speed = 1.2;
        dirty = true;
      };
      showThing(name, false).then(go, go);
    },
    /** 곧 보일 사물들을 하나씩 미리 짜 둔다 */
    async warm(names) {
      for (const name of names) {
        const thing = await fetchThing(name).catch(() => null);
        await building;
        if (thing) prime(thing);
      }
    },
    readInk,
    /** 화면의 이 자리가 큰 글자 위인지. 글자가 바뀌는 동안에는 아니다 */
    hitsInk(x, y) {
      if (view !== "home" || trip.to !== 0 || !ink || turnover.at < 1 || awayNow > 0 || home.flow < FLOW_SECONDS * 0.8) return false;
      return ink.solid(x - ink.box[0], y - home.top - ink.box[1]);
    },
    /** 댄서의 턱 아래, 팔과의 사이가 보이는 자리 [x, y] (가입 안내 칸의 왼쪽 위에서부터, px) */
    hintAt() {
      probe.copy(gap).project(camera);
      return [((probe.x + 1) / 2) * width, ((1 - probe.y) / 2) * height];
    },
    /** 화면의 이 자리가 댄서 위인지 */
    hitsDancer(x, y) {
      if (view !== "home" || trip.to !== 0 || !dancerReady || home.flow < FLOW_SECONDS * 0.8) return false;
      const ray = rayAt(...toNdc(x, y));
      return body.some(({ a, b, r }) => Math.sqrt(ray.distanceSqToSegment(a, b, probe)) < r && probe.y > u.uFloor.value + 0.02);
    },
    /** 화면의 이 자리에 있는 사물의 조각 번호 (없으면 -1) */
    hitsThing(x, y) {
      if (!current || view === null || view === "home" || trip.t < 1 || u.uEnter.value < 1) return -1;
      const [mx, my] = toNdc(x, y);
      let best = -1, closest = 1;
      const parts = THINGS[current.name].parts;
      const k = u.uScale.value;
      const perUnit = 1 / (Math.tan(rad(camera.fov / 2)) * 3.4);
      parts.forEach((_, i) => {
        const s = current.spots[i];
        const [rx, ry] = current.bend ? [0.92, 0.42] : current.reach[i];
        probe.set(4.6 - s.z * k, 1.16 + (s.y + (current.bend ? 0.12 : 0)) * k, s.x * k).project(camera);
        const dx = ((mx - probe.x - u.uShift.value.x) * camera.aspect) / (rx * k * perUnit);
        const dy = (my - probe.y - u.uShift.value.y) / (ry * k * perUnit);
        const d = dx * dx + dy * dy;
        if (d < closest) { closest = d; best = i; }
      });
      return best;
    },
    /** 누름: 물결이 퍼지고, 사물이면 한 바퀴 돈다 */
    press(x, y, item = -1) {
      if (calm) return;
      const [nx, ny] = toNdc(x, y);
      u.uPulseAt.value.set(nx, ny);
      onPlane(nx, ny, u.uPulseHit.value);
      u.uPulse.value = 0;
      if (item < 0) return;
      const s = spins[item];
      s.to += Math.PI * 2 * (nx - u.uShift.value.x > 0 ? -1 : 1);
      if (s.to === 0) s.to = Math.PI * 2;
      s.hv = 5.5;
    },
    dispose() {
      cancelAnimationFrame(raf);
      gone = true;
      weaver.terminate();
      spare?.terminate();
      stopTilt();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      for (const job of Object.values(things)) job.then((t) => t.mesh.dispose(), () => {});
      for (const object of [glow, dust, bodyShade, thingShade, dots, ...letters]) {
        object.geometry.dispose();
        object.material.dispose();
      }
      u.uInk.value.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
