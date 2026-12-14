import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { placePanel } from "./placePanel";
import { curvePointAt, floorHeightAt, markObject, stageOutline, stageShape } from "./formationModel";

/**
 * 3D 보기: 무대 위 인원을 사람 모양으로 세워 본다 (드래그로 돌려 보기, 휠 · 두 손가락으로 확대).
 * 좌표: 저장 좌표 x → X, y(뒤 0 → 앞 depth) → Z(+ 가 관객 쪽). 무대 가운데가 원점.
 * positions[id] = { x, y, facing?(도, 0 = 관객 쪽, 시계 방향), level?(0 서기 · 1 숙이기 · 2 앉기 · 3 눕기, 이동 중엔 소수) }
 */

const THIGH = 0.45;
/** 무대 아래 공간이 있을 때 무대 높이 (m) */
const STAGE_H = 0.8;
const SHIN = 0.45;
const DEG = Math.PI / 180;

/** 몸 높이 → 무릎 굽힘 · 상체 숙임 (라디안). 0~2 사이 값은 이어서 */
function poseFor(level) {
  const l = Math.min(3, Math.max(0, level || 0));
  // 2 → 3: 앉은 자세에서 다리 펴며 뒤로 눕는다 (lie: 0 → 1)
  const lie = Math.max(0, l - 2);
  const knee = l <= 1 ? l * 35 : l <= 2 ? 35 + (l - 1) * 40 : 75 * (1 - lie);
  const lean = l <= 1 ? l * 45 : l <= 2 ? 45 - (l - 1) * 20 : 25 * (1 - lie);
  return { knee: knee * DEG, lean: lean * DEG, lie };
}

function labelTexture(text) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = "700 44px Pretendard, 'Noto Sans KR', sans-serif";
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 24;
  canvas.width = w;
  canvas.height = 64;
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(0,0,0,0.75)";
  ctx.strokeText(text, w / 2, 33);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, w / 2, 33);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, aspect: w / 64 };
}

/** 몸 색이 밝으면 진한 숫자, 어두우면 흰 숫자 (2D 무대와 같게) */
function numberInk(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ""));
  if (!m) return "#141414";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#141414" : "#ffffff";
}

/** 몸에 적는 글자 (머리 번호 · 배 "앞" · 등 "뒤"), 바탕 투명 */
function textTexture(text, ink) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = ink;
  ctx.font = `800 ${text.length >= 2 ? 80 : 104}px Pretendard, 'Noto Sans KR', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 64, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 사람 모양: 머리 · 몸통 · 팔 · 다리 (관절마다 그룹이라 자세를 바꿀 수 있다) */
function makeFigure(geo, dancer) {
  const mat = new THREE.MeshStandardMaterial({ color: dancer.color, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
  const mesh = (g, m = mat) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = true;
    o.userData.dancerId = dancer.id;
    return o;
  };

  const root = new THREE.Group();
  const tilt = new THREE.Group(); // 눕기용
  root.add(tilt);
  const hips = new THREE.Group();
  tilt.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);
  const body = mesh(geo.torso);
  body.position.y = 0.3;
  torso.add(body);
  const head = mesh(geo.head);
  head.position.y = 0.8;
  torso.add(head);
  // 얼굴 쪽 표시 (보는 방향)
  // 리허설처럼 배 · 등에 번호
  const numMat = new THREE.MeshBasicMaterial({ transparent: true });
  const decal = (g, m, y, z, back) => {
    const o = mesh(g, m);
    o.castShadow = false;
    o.position.set(0, y, z);
    if (back) o.rotation.y = Math.PI;
    torso.add(o);
  };
  decal(geo.bodyNum, numMat, 0.34, 0.156, false);
  decal(geo.bodyNum, numMat, 0.34, -0.156, true);


  const arms = [-1, 1].map((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.2, 0.55, 0);
    shoulder.rotation.z = side * 0.12;
    const upper = mesh(geo.upperArm);
    upper.position.y = -0.15;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    const fore = mesh(geo.foreArm);
    fore.position.y = -0.14;
    elbow.add(fore);
    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  });

  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, 0, 0);
    // 기본 자세: 발을 어깨 너비(±0.2m)로 벌린다
    hip.rotation.z = side * 0.11;
    const thigh = mesh(geo.thigh);
    thigh.position.y = -THIGH / 2;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    const shin = mesh(geo.shin);
    shin.position.y = -SHIN / 2;
    knee.add(shin);
    const foot = mesh(geo.foot, dark);
    foot.position.set(0, -SHIN, 0.06);
    foot.rotation.z = -side * 0.11; // 발바닥은 바닥에 평평하게
    knee.add(foot);
    hip.add(knee);
    hips.add(hip);
    return { hip, knee, foot };
  });

  // 보는 쪽: 발 밑 화살표 (몸 색)
  const arrow = new THREE.Mesh(geo.arrow, mat);
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.y = 0.012;
  arrow.userData.dancerId = dancer.id;
  root.add(arrow);

  const ring = new THREE.Mesh(geo.ring, geo.ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  ring.visible = false;
  root.add(ring);

  const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  label.renderOrder = 10;
  root.add(label);

  const figure = { root, tilt, hips, torso, arms, legs, ring, label, mat, dark, numMat, name: null, level: null, num: null };
  setLabel(figure, dancer.name);
  return figure;
}

function setLabel(figure, name) {
  if (figure.name === name) return;
  figure.name = name;
  figure.label.material.map?.dispose();
  const { texture, aspect } = labelTexture(name || "");
  figure.label.material.map = texture;
  figure.label.material.needsUpdate = true;
  figure.label.scale.set(0.26 * aspect, 0.26, 1);
}

function setNumber(figure, n, color) {
  const key = `${n}${color}`;
  if (figure.num === key) return;
  figure.num = key;
  const ink = numberInk(color);
  figure.numMat.map?.dispose();
  figure.numMat.map = textTexture(String(n), ink);
  figure.numMat.needsUpdate = true;
}

function setPose(figure, level) {
  if (figure.level === level) return;
  figure.level = level;
  const { knee, lean, lie } = poseFor(level);
  const hipY = (THIGH + SHIN) * Math.cos(knee);
  figure.hips.position.y = hipY;
  // 눕기: 몸 전체를 뒤로 눕혀 등을 바닥에, 발은 보는 쪽으로. 엉덩이가 제자리에 오게 민다
  figure.tilt.rotation.x = (-Math.PI / 2) * lie;
  figure.tilt.position.set(0, 0.15 * lie, hipY * lie);
  figure.torso.rotation.x = lean;
  for (const leg of figure.legs) {
    leg.hip.rotation.x = -knee;
    leg.knee.rotation.x = 2 * knee;
    leg.foot.rotation.x = -knee;
  }
  for (const arm of figure.arms) {
    // 숙여도 팔은 아래로 늘어지게
    arm.shoulder.rotation.x = -lean * 0.85;
    arm.elbow.rotation.x = (-0.15 - Math.min(level, 2) * 0.2) * (1 - lie) - 0.05 * lie;
  }
  // 이름은 머리 위
  const headTop = hipY + Math.cos(lean) * 0.92;
  figure.label.position.set(0, (headTop + 0.3) * (1 - lie) + 0.7 * lie, -0.9 * lie);
}

/** 이전 · 다음 대형 자리에 세우는 흐린 사람 (고를 수 없고 이름 없음) */
function makeGhost(geo, dancer, opacity) {
  const g = makeFigure(geo, dancer);
  for (const m of [g.mat, g.dark, g.numMat]) {
    m.transparent = true;
    m.opacity = opacity;
    m.depthWrite = false;
  }
  g.root.traverse((o) => {
    o.castShadow = false;
    delete o.userData.dancerId;
  });
  g.label.visible = false;
  return g;
}

/** 저장 좌표 → 무대 가운데 원점 3D 좌표 */
const pathPoints = (from, to, bend, cx, cz, y) => {
  const pts = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    const p = bend ? curvePointAt(from, to, bend, t) : { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    pts.push(new THREE.Vector3(p.x - cx, y, p.y - cz));
  }
  return pts;
};

/** 방향 정하는 원: 저장 좌표 각도(0 = 관객 쪽, 90 = 관객이 볼 때 오른쪽), 45° 단위 */
const snapFacing = (vx, vy) => {
  const deg = (Math.atan2(vx, vy) * 180) / Math.PI;
  return ((Math.round(deg / 45) * 45) % 360 + 360) % 360;
};

function disposeFigure(figure) {
  figure.mat.dispose();
  figure.dark.dispose();
  figure.numMat.map?.dispose();
  figure.numMat.dispose();
  figure.label.material.map?.dispose();
  figure.label.material.dispose();
}

/** 무대 바닥 · 1m 칸 · 관객 표시 */
function buildStage(stage) {
  const group = new THREE.Group();
  const shape = stageShape(stage);
  const cx = shape.width / 2;
  const cz = shape.depth / 2;
  const disposables = [];
  const keep = (o) => {
    if (o.geometry) disposables.push(o.geometry);
    if (o.material) disposables.push(o.material);
    return o;
  };

  // 무대 아래 공간이 있으면 무대를 STAGE_H 만큼 올린다 (무대 위 0, 아래 -STAGE_H)
  const outline = stageOutline(shape);
  const drop = shape.floor ? STAGE_H : 0;
  const onStage = (x, y) => {
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
      const a = outline[i];
      const c = outline[j];
      if (a.y > y !== c.y > y && x < ((c.x - a.x) * (y - a.y)) / (c.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  };
  /** 그 자리 바닥 높이: 무대 위 0, 무대 아래 공간 -drop (테두리 위는 무대로) */
  const base = (x, y) => (drop && !onStage(x, y) && !onStage(x + 0.001, y + 0.001) && !onStage(x - 0.001, y - 0.001) ? -drop : 0);

  if (shape.floor) {
    const f = shape.floor;
    const plane = keep(
      new THREE.Mesh(
        new THREE.PlaneGeometry(f.x1 - f.x0, f.y1 - f.y0),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 1 }),
      ),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set((f.x0 + f.x1) / 2 - cx, -drop - 0.002, (f.y0 + f.y1) / 2 - cz);
    plane.receiveShadow = true;
    group.add(plane);
  }

  // 본무대 + 돌출 무대: 두께 있는 판 (아래 공간이 있으면 그 바닥까지)
  const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x - cx, -(p.y - cz))));
  const THICK = drop || 0.25;
  const slab = keep(
    new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.9 }),
    ),
  );
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -THICK;
  slab.receiveShadow = true;
  group.add(slab);

  // 1m 칸
  const b = shape.bounds;
  // 칸 선은 1m 조각마다 그 자리 높이에
  const pts = [];
  const seg = (x0, y0, x1, y1) => {
    const h = base((x0 + x1) / 2, (y0 + y1) / 2) + 0.003;
    pts.push(x0 - cx, h, y0 - cz, x1 - cx, h, y1 - cz);
  };
  const ys = [b.y0, ...Array.from({ length: Math.max(0, Math.floor(b.y1) - Math.ceil(b.y0) + 1) }, (_, i) => Math.ceil(b.y0) + i), b.y1];
  const xs = [b.x0, ...Array.from({ length: Math.max(0, Math.floor(b.x1) - Math.ceil(b.x0) + 1) }, (_, i) => Math.ceil(b.x0) + i), b.x1];
  for (let x = Math.ceil(b.x0); x <= Math.floor(b.x1); x += 1) {
    for (let k = 0; k < ys.length - 1; k += 1) if (ys[k + 1] > ys[k]) seg(x, ys[k], x, ys[k + 1]);
  }
  for (let y = Math.ceil(b.y0); y <= Math.floor(b.y1); y += 1) {
    for (let k = 0; k < xs.length - 1; k += 1) if (xs[k + 1] > xs[k]) seg(xs[k], y, xs[k + 1], y);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  group.add(keep(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x3a3a40 }))));

  // 가운데 세로선
  const midGeo = new THREE.BufferGeometry();
  midGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.004, -cz, 0, 0.004, cz], 3));
  group.add(keep(new THREE.LineSegments(midGeo, new THREE.LineBasicMaterial({ color: 0x6b6b73 }))));

  // 마킹(바닥 테이프) · 사물(큐브 · 계단 · 단상 · 기둥)
  for (const m of stage.marks ?? []) {
    const g = new THREE.Group();
    g.position.set(m.x - cx, base(m.x, m.y), m.y - cz);
    g.rotation.y = -(m.rot || 0) * DEG;
    const mat = keep({ material: new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.7 }) }).material;
    const box = (w, h, d, x, y, z) => {
      const o = new THREE.Mesh(keep({ geometry: new THREE.BoxGeometry(w, h, d) }).geometry, mat);
      o.position.set(x, y, z);
      o.castShadow = h > 0.05;
      o.receiveShadow = true;
      g.add(o);
    };
    const obj = markObject(m);
    if (obj?.round) {
      const o = new THREE.Mesh(keep({ geometry: new THREE.CylinderGeometry(obj.w / 2, obj.w / 2, obj.h, 28) }).geometry, mat);
      o.position.y = obj.h / 2;
      o.castShadow = true;
      o.receiveShadow = true;
      g.add(o);
    } else if (obj?.steps) {
      // 앞(+Z)이 첫 칸, 뒤로 갈수록 높게
      const step = obj.d / obj.steps;
      for (let i = 0; i < obj.steps; i += 1) {
        const h = (obj.h * (i + 1)) / obj.steps;
        box(obj.w, h, step, 0, h / 2, obj.d / 2 - (i + 0.5) * step);
      }
    } else if (obj) {
      box(obj.w, obj.h, obj.d, 0, obj.h / 2, 0);
    } else {
      // 바닥 테이프: 2D 그림과 같은 선 (S = 0.17)
      const S = 0.17;
      const T = 0.045;
      const y = 0.006;
      if (m.shape === "dot") box(0.14, 0.004, 0.14, 0, y, 0);
      else if (m.shape === "line") box(S * 2.8, 0.004, T, 0, y, 0);
      else if (m.shape === "plus") {
        box(S * 2, 0.004, T, 0, y, 0);
        box(T, 0.004, S * 2, 0, y, 0);
      } else if (m.shape === "x") {
        const a = new THREE.Group();
        a.rotation.y = Math.PI / 4;
        g.add(a);
        // X 자는 45° 돌린 +자
        a.add(new THREE.Mesh(keep({ geometry: new THREE.BoxGeometry(S * 2.8, 0.004, T) }).geometry, mat).translateY(y));
        a.add(new THREE.Mesh(keep({ geometry: new THREE.BoxGeometry(T, 0.004, S * 2.8) }).geometry, mat).translateY(y));
      } else {
        // T 자: 가로 막대가 무대 뒤쪽
        box(S * 2, 0.004, T, 0, y, -S);
        box(T, 0.004, S * 2, 0, y, 0);
      }
    }
    group.add(g);
  }

  // 관객 쪽 글자
  const { texture, aspect } = labelTexture("관객");
  const audMat = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.7 });
  disposables.push(texture, audMat);
  const aud = new THREE.Sprite(audMat);
  aud.scale.set(0.4 * aspect, 0.4, 1);
  aud.position.set(0, 0.25 - drop, b.y1 - cz + 1);
  group.add(aud);

  /** 사람 · 원이 설 높이: 바닥 + 사물 위 */
  const heightAt = (x, y) => base(x, y) + floorHeightAt(stage.marks, x, y);
  return { group, cx, cz, heightAt, size: Math.max(b.x1 - b.x0, b.y1 - b.y0), dispose: () => disposables.forEach((d) => d.dispose()) };
}

function clearExtras(ctx) {
  if (!ctx.extras) return;
  ctx.scene.remove(ctx.extras.group);
  for (const g of ctx.extras.ghosts) disposeFigure(g);
  for (const d of ctx.extras.extra) d.dispose();
  ctx.extras = null;
  ctx.dirty = true;
}

function clearRing(ctx) {
  if (!ctx.ring) return;
  ctx.scene.remove(ctx.ring.group);
  for (const d of ctx.ring.disposables) d.dispose();
  ctx.ring = null;
  ctx.dirty = true;
}

const Formation3D = ({
  stage,
  dancers,
  positions,
  selectedIds,
  flipped = false,
  onSelect,
  previousPositions = null,
  prevCurves = null,
  nextPositions = null,
  nextFrom = null,
  nextCurves = null,
  facingRing = null,
  facingPanel = null,
}) => {
  const panelRef = useRef(null);
  const hostRef = useRef(null);
  const ctxRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  const ringRef = useRef(facingRing);
  useEffect(() => {
    onSelectRef.current = onSelect;
    ringRef.current = facingRing;
  }, [onSelect, facingRing]);

  // 장면 · 카메라 · 조명은 한 번만
  useEffect(() => {
    const host = hostRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x303036, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(4, 12, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -25;
    sun.shadow.camera.right = 25;
    sun.shadow.camera.top = 25;
    sun.shadow.camera.bottom = -25;
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 2;
    controls.maxDistance = 80;
    controls.target.set(0, 0.6, 0);

    const geo = {
      torso: new THREE.CapsuleGeometry(0.15, 0.3, 4, 12),
      head: new THREE.SphereGeometry(0.11, 16, 12),
      bodyNum: new THREE.PlaneGeometry(0.25, 0.25),
      // 발 밑 화살표: 선택 고리 바깥, 앞(+Z)을 가리킨다
      arrow: new THREE.ShapeGeometry(
        new THREE.Shape([new THREE.Vector2(0, -0.66), new THREE.Vector2(-0.14, -0.44), new THREE.Vector2(0.14, -0.44)]),
      ),
      upperArm: new THREE.CapsuleGeometry(0.05, 0.22, 3, 8),
      foreArm: new THREE.CapsuleGeometry(0.045, 0.2, 3, 8),
      thigh: new THREE.CapsuleGeometry(0.07, THIGH - 0.1, 3, 8),
      shin: new THREE.CapsuleGeometry(0.06, SHIN - 0.1, 3, 8),
      foot: new THREE.BoxGeometry(0.1, 0.05, 0.22),
      ring: new THREE.RingGeometry(0.32, 0.38, 32),
      ringMat: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
    };

    const ctx = { renderer, scene, camera, controls, geo, figures: new Map(), stage: null, dirty: true, camKey: null };
    ctxRef.current = ctx;

    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      ctx.dirty = true;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const moved = controls.update();
      if (moved || ctx.dirty) {
        ctx.dirty = false;
        renderer.render(scene, camera);
        // 3D 설정 창: 방향 원 앞쪽(화면 아래쪽) 끝에 붙여 따라다니게
        const panel = panelRef.current;
        if (panel && ctx.ring) {
          const { c, r, y } = ctx.ring;
          const { cx, cz } = ctx.stage;
          let best = null;
          for (let k = 0; k < 16; k += 1) {
            const a = (k / 16) * Math.PI * 2;
            const v = new THREE.Vector3(c.x - cx + Math.sin(a) * r, y, c.y - cz + Math.cos(a) * r).project(camera);
            if (!best || v.y < best.y) best = v;
          }
          placePanel(panel, host, ((best.x + 1) / 2) * host.clientWidth, ((1 - best.y) / 2) * host.clientHeight);
        }
      }
    };
    controls.addEventListener("change", () => {
      ctx.dirty = true;
    });
    loop();

    // 탭(끌지 않고 누르기)으로 사람 고르기
    const el = renderer.domElement;
    let down = null;
    let turning = null; // 방향 원을 돌리는 중
    const rayAt = (e) => {
      const rect = el.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1),
        camera,
      );
      return ray;
    };
    // 방향 원 높이의 바닥에서 누른 점 (무대 저장 좌표)
    const floorPoint = (e) => {
      const ring = ctx.ring;
      if (!ring) return null;
      const hit = new THREE.Vector3();
      if (!rayAt(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -ring.y), hit)) return null;
      return { x: hit.x + ctx.stage.cx, y: hit.z + ctx.stage.cz };
    };
    const turnTo = (e, phase) => {
      const p = floorPoint(e);
      const ring = ctx.ring;
      if (!p || !ring) return;
      ringRef.current?.onRotate(snapFacing(p.x - ring.c.x, p.y - ring.c.y), phase);
    };
    const onDown = (e) => {
      down = { x: e.clientX, y: e.clientY };
      const ring = ctx.ring;
      const p = ring ? floorPoint(e) : null;
      if (p && Math.abs(Math.hypot(p.x - ring.c.x, p.y - ring.c.y) - ring.r) < 0.45) {
        turning = e.pointerId;
        controls.enabled = false;
        el.setPointerCapture?.(e.pointerId);
        ringRef.current?.onRotate(null, "start");
        turnTo(e, "move");
      }
    };
    const onMove = (e) => {
      if (turning === e.pointerId) turnTo(e, "move");
    };
    const onUp = (e) => {
      if (turning != null) {
        turning = null;
        controls.enabled = true;
        down = null;
        ringRef.current?.onRotate(null, "end");
        return;
      }
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      down = null;
      const ray = rayAt(e);
      const roots = [...ctx.figures.values()].map((f) => f.root);
      const hit = ray.intersectObjects(roots, true).find((h) => h.object.userData.dancerId);
      onSelectRef.current?.(hit ? hit.object.userData.dancerId : null, e.shiftKey || e.metaKey || e.ctrlKey);
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      clearExtras(ctx);
      clearRing(ctx);
      controls.dispose();
      for (const f of ctx.figures.values()) disposeFigure(f);
      ctx.stage?.dispose();
      for (const g of Object.values(geo)) g.dispose();
      renderer.dispose();
      el.remove();
      ctxRef.current = null;
    };
  }, []);

  // 무대 바뀌면 바닥 다시 · 카메라는 처음 · 관객/뒤 보기 바뀔 때만 제자리로
  const stageKey = JSON.stringify(stage);
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    if (ctx.stage) {
      ctx.scene.remove(ctx.stage.group);
      ctx.stage.dispose();
    }
    ctx.stage = buildStage(JSON.parse(stageKey));
    ctx.scene.add(ctx.stage.group);
    const camKey = `${flipped}`;
    if (ctx.camKey !== camKey) {
      ctx.camKey = camKey;
      const d = ctx.stage.size;
      const side = flipped ? -1 : 1;
      ctx.camera.position.set(0, d * 0.75 + 2, side * (d * 0.95 + 3));
      ctx.controls.target.set(0, 0.6, 0);
      ctx.controls.update();
    }
    ctx.dirty = true;
  }, [stageKey, flipped]);

  // 사람 · 자리 · 자세
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || !ctx.stage) return;
    const { cx, cz } = ctx.stage;
    const alive = new Set();
    const numbers = new Map(dancers.map((d, i) => [d.id, i + 1]));
    for (const dancer of dancers) {
      const p = positions?.[dancer.id];
      if (!p) continue;
      alive.add(dancer.id);
      let f = ctx.figures.get(dancer.id);
      if (!f) {
        f = makeFigure(ctx.geo, dancer);
        ctx.figures.set(dancer.id, f);
        ctx.scene.add(f.root);
      }
      f.mat.color.set(dancer.color);
      setLabel(f, dancer.name);
      setNumber(f, numbers.get(dancer.id), dancer.color);
      setPose(f, p.level || 0);
      // 단상 · 계단 · 큐브 위에 있으면 그 높이에 선다
      f.root.position.set(p.x - cx, ctx.stage.heightAt(p.x, p.y), p.y - cz);
      f.root.rotation.y = (p.facing || 0) * DEG;
      f.ring.visible = Boolean(selectedIds?.has?.(dancer.id));
    }
    for (const [id, f] of ctx.figures) {
      if (alive.has(id)) continue;
      ctx.scene.remove(f.root);
      disposeFigure(f);
      ctx.figures.delete(id);
    }
    ctx.dirty = true;
  }, [dancers, positions, selectedIds, stageKey]);

  // 이전 대형(흐린 사람 + 실선) · 다음 대형(더 흐린 사람 + 점선)
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || !ctx.stage) return;
    clearExtras(ctx);
    const { cx, cz } = ctx.stage;
    const group = new THREE.Group();
    const ghosts = [];
    const extra = [];
    const add = (dancer, at, opacity) => {
      const g = makeGhost(ctx.geo, dancer, opacity);
      setNumber(g, dancers.indexOf(dancer) + 1, dancer.color);
      setPose(g, at.level || 0);
      g.root.position.set(at.x - cx, ctx.stage.heightAt(at.x, at.y), at.y - cz);
      g.root.rotation.y = (at.facing || 0) * DEG;
      group.add(g.root);
      ghosts.push(g);
    };
    const line = (pts, color, dashed) => {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.8 })
        : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 });
      const l = new THREE.Line(geo, mat);
      if (dashed) l.computeLineDistances();
      extra.push(geo, mat);
      group.add(l);
    };
    for (const dancer of dancers) {
      const now = positions?.[dancer.id];
      if (!now) continue;
      const prev = previousPositions?.[dancer.id];
      if (prev) {
        add(dancer, prev, 0.22);
        line(pathPoints(prev, now, prevCurves?.[dancer.id], cx, cz, 0.02), dancer.color, false);
      }
      const next = nextPositions?.[dancer.id];
      if (next) {
        const from = nextFrom?.[dancer.id] ?? now;
        add(dancer, next, 0.14);
        line(pathPoints(from, next, nextCurves?.[dancer.id], cx, cz, 0.025), dancer.color, true);
      }
    }
    ctx.scene.add(group);
    ctx.extras = { group, ghosts, extra };
    ctx.dirty = true;
  }, [dancers, positions, previousPositions, prevCurves, nextPositions, nextFrom, nextCurves, stageKey]);

  // 방향 정하는 원: 고른 사람들 가운데에, 손잡이를 돌려 8방향
  const ringIds = facingRing?.ids?.join(",") ?? "";
  const ringFacing = facingRing?.facing ?? null;
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || !ctx.stage) return;
    clearRing(ctx);
    const ids = ringIds ? ringIds.split(",") : [];
    const pts = ids.map((id) => positions?.[id]).filter(Boolean);
    if (pts.length === 0) return;
    const { cx, cz } = ctx.stage;
    const c = { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
    const r = Math.max(0.9, ...pts.map((p) => Math.hypot(p.x - c.x, p.y - c.y) + 0.6));
    const y = Math.max(...pts.map((p) => ctx.stage.heightAt(p.x, p.y))) + 0.03;
    const group = new THREE.Group();
    group.position.set(c.x - cx, y, c.y - cz);
    const disposables = [];
    const mesh = (geo, mat) => {
      disposables.push(geo, mat);
      const m = new THREE.Mesh(geo, mat);
      group.add(m);
      return m;
    };
    const white = (opacity) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthTest: false });
    const band = mesh(new THREE.RingGeometry(r - 0.03, r + 0.03, 64), white(0.85));
    band.rotation.x = -Math.PI / 2;
    for (let k = 0; k < 8; k += 1) {
      const a = (k * 45 * Math.PI) / 180;
      const dot = mesh(new THREE.CircleGeometry(0.06, 16), white(0.6));
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(Math.sin(a) * r, 0.001, Math.cos(a) * r);
    }
    // 손잡이 + 가운데에서 이어지는 선
    const f = ((ringFacing ?? 0) * Math.PI) / 180;
    const knob = mesh(new THREE.CircleGeometry(0.17, 24), white(ringFacing == null ? 0.5 : 1));
    knob.rotation.x = -Math.PI / 2;
    knob.position.set(Math.sin(f) * r, 0.002, Math.cos(f) * r);
    const spokeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.002, 0), new THREE.Vector3(Math.sin(f) * r, 0.002, Math.cos(f) * r)]);
    const spokeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthTest: false });
    disposables.push(spokeGeo, spokeMat);
    group.add(new THREE.Line(spokeGeo, spokeMat));
    group.traverse((o) => {
      o.renderOrder = 20;
    });
    ctx.scene.add(group);
    ctx.ring = { group, disposables, c, r, y };
    ctx.dirty = true;
  }, [ringIds, ringFacing, positions, stageKey]);

  return (
    <div className="fm3d" ref={hostRef}>
      {failed ? <p className="fm3d__fail">이 기기에서는 3D 보기를 쓸 수 없어요</p> : null}
      {facingRing && facingPanel ? (
        <div ref={panelRef} className="fmFacingPanel" style={{ visibility: "hidden" }}>
          {facingPanel}
        </div>
      ) : null}
    </div>
  );
};

export default Formation3D;
