import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { placePanel } from "./placePanel";
import { DEG, disposeFigure, labelTexture, makeFigure, makeGeometry, makeGhost, setCheers, setLabel, setNumber, setPose } from "./figure3d";
import { curvePointAt, distanceMarks, floorHeightAt, gridXs, gridYs, markObject, stageOutline, stageShape } from "./formationModel";

/**
 * 3D 보기: 무대 위 인원을 사람 모양으로 세워 본다 (드래그로 돌려 보기, 휠 · 두 손가락으로 확대).
 * 좌표: 저장 좌표 x → X, y(뒤 0 → 앞 depth) → Z(+ 가 관객 쪽). 무대 가운데가 원점.
 * positions[id] = { x, y, facing?(도, 0 = 관객 쪽, 시계 방향), level?(0 서기 · 1 숙이기 · 2 앉기 · 3 눕기, 이동 중엔 소수) }
 */

/** 무대 아래 공간이 있을 때 무대 높이 (m) */
const STAGE_H = 0.8;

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

  const b = shape.bounds;
  // 칸 선은 칸 조각마다 그 자리 높이에
  const pts = [];
  const seg = (x0, y0, x1, y1) => {
    const h = base((x0 + x1) / 2, (y0 + y1) / 2) + 0.003;
    pts.push(x0 - cx, h, y0 - cz, x1 - cx, h, y1 - cz);
  };
  // 무대 설정의 한 칸 (가운데 · 앞 가장자리에서 시작)
  const gx = gridXs(stage, b.x0 - 1e-3, b.x1 + 1e-3);
  const gy = gridYs(stage, b.y0 - 1e-3, b.y1 + 1e-3);
  // 무대 가장자리에서도 끊어야 높이가 맞다
  const st = shape.thrust;
  const cuts = (list, lo, hi) => [...new Set([lo, ...list, hi].map((v) => Math.min(hi, Math.max(lo, v))))].sort((p, q) => p - q);
  const ys = cuts([...gy, 0, shape.depth, ...(st ? [shape.depth + st.depth] : [])], b.y0, b.y1);
  const xs = cuts([...gx, 0, shape.width, ...(st ? [st.x, st.x + st.width] : [])], b.x0, b.x1);
  for (const x of gx) {
    for (let k = 0; k < ys.length - 1; k += 1) if (ys[k + 1] > ys[k]) seg(x, ys[k], x, ys[k + 1]);
  }
  for (const y of gy) {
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

  // 무대 숫자: 바닥 테이프처럼 앞 · 왼쪽 가장자리 안쪽에 눕혀서 (2D 와 같은 자리)
  const frontAt = (x) => (st && x >= st.x - 1e-6 && x <= st.x + st.width + 1e-6 ? shape.depth + st.depth : shape.depth);
  const numberAt = (label, x, z) => {
    const { texture: tex, aspect: asp } = labelTexture(String(label));
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false });
    disposables.push(tex, mat);
    const geom = new THREE.PlaneGeometry(0.34 * asp, 0.34);
    disposables.push(geom);
    const m = new THREE.Mesh(geom, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x - cx, 0.006, z - cz);
    group.add(m);
  };
  const nums = distanceMarks(stage);
  for (const { x, label } of nums.xs) numberAt(label, x, frontAt(x) - 0.2);
  for (const { y, label } of nums.ys) numberAt(label, 0.22, y);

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
  // 무대를 돌려 봐도 3D 는 앞(관객 쪽)에서 본다. true 면 뒤에서
  flipped = false,
  onSelect,
  previousPositions = null,
  prevCurves = null,
  nextPositions = null,
  nextFrom = null,
  nextCurves = null,
  facingRing = null,
  facingPanel = null,
  // 사람 끌어 옮기기: { onStart(ids), onMove({ dx, dy }, grabbedId, ids), onEnd() } (2D 무대와 같은 약속). 없으면 못 옮김
  drag = null,
  // Shift + 끌기로 고른 영역 안 사람들 (ids). 없으면 영역 고르기 없음
  onSelectArea = null,
}) => {
  const panelRef = useRef(null);
  const hostRef = useRef(null);
  const ctxRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  const ringRef = useRef(facingRing);
  const dragRef = useRef(drag);
  const selectedRef = useRef(selectedIds);
  const areaRef = useRef(onSelectArea);
  useEffect(() => {
    areaRef.current = onSelectArea;
    onSelectRef.current = onSelect;
    ringRef.current = facingRing;
    dragRef.current = drag;
    selectedRef.current = selectedIds;
  }, [onSelect, facingRing, drag, selectedIds, onSelectArea]);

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

    const geo = makeGeometry();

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
          // 원 둘레 + 사람 키 높이까지 화면 범위 (창이 사람을 가리지 않게)
          const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
          for (let k = 0; k < 16; k += 1) {
            const a = (k / 16) * Math.PI * 2;
            for (const up of [0, 1.9]) {
              const v = new THREE.Vector3(c.x - cx + Math.sin(a) * r, y + up, c.y - cz + Math.cos(a) * r).project(camera);
              const sx = ((v.x + 1) / 2) * host.clientWidth;
              const sy = ((1 - v.y) / 2) * host.clientHeight;
              box.x0 = Math.min(box.x0, sx);
              box.x1 = Math.max(box.x1, sx);
              box.y0 = Math.min(box.y0, sy);
              box.y1 = Math.max(box.y1, sy);
            }
          }
          placePanel(panel, host, box);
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
    let moving = null; // 사람을 끄는 중 { id, pointerId, y, start, ids, started }
    let area = null; // Shift + 끌기 · 터치 꾹 누른 다음 끌기 영역 { pointerId, x0, y0, x1, y1, moved, touch }
    let pressTimer = null; // 터치 꾹 누르기
    let taps = null; // 같은 사람 빠르게 누른 횟수 { id, n, at }
    const cheersTimers = [];
    let touches = 0;
    const stopPress = () => {
      if (pressTimer) window.clearTimeout(pressTimer);
      pressTimer = null;
    };
    // 빈 곳을 꾹(0.5초) 누르면 그다음 움직임은 화면 돌리기 대신 영역 고르기 (누른 자리에 표시)
    const armArea = (e) => {
      const isTouch = e.pointerType === "touch";
      if ((isTouch ? touches !== 1 : e.button !== 0) || !areaRef.current) return;
      const p = local(e);
      const pointerId = e.pointerId;
      stopPress();
      pressTimer = window.setTimeout(() => {
        pressTimer = null;
        if (!down || moving || turning != null || (isTouch && touches !== 1)) return;
        area = { pointerId, x0: p.x, y0: p.y, x1: p.x, y1: p.y, moved: false, held: true };
        controls.enabled = false;
        armed.style.left = `${p.x}px`;
        armed.style.top = `${p.y}px`;
        armed.hidden = false;
        host.classList.add("fm3d--armed");
        navigator.vibrate?.(12);
      }, 500);
    };
    const disarm = () => {
      armed.hidden = true;
      host.classList.remove("fm3d--armed");
    };
    const box = document.createElement("div");
    box.className = "fm3d__marquee";
    box.hidden = true;
    host.appendChild(box);
    const armed = document.createElement("div");
    armed.className = "fm3d__armed";
    armed.hidden = true;
    host.appendChild(armed);
    const local = (e) => {
      const r = host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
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
    // 높이 y 인 바닥 평면에서 누른 점 (무대 저장 좌표)
    const planePoint = (e, y) => {
      const hit = new THREE.Vector3();
      if (!rayAt(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), hit)) return null;
      return { x: hit.x + ctx.stage.cx, y: hit.z + ctx.stage.cz };
    };
    const dancerAt = (e) => {
      const roots = [...ctx.figures.values()].map((f) => f.root);
      return rayAt(e).intersectObjects(roots, true).find((h) => h.object.userData.dancerId)?.object.userData.dancerId ?? null;
    };
    // 방향 원을 잡는 동안: 가운데에서 손가락 자리까지 선 + 점
    const showPull = (p) => {
      const ring = ctx.ring;
      if (!p || !ring) return;
      const { cx, cz } = ctx.stage;
      if (!ctx.pull) {
        const mat = new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false });
        const geom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        const line = new THREE.Line(geom, mat);
        const dotGeo = new THREE.RingGeometry(0.09, 0.15, 24);
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        line.renderOrder = 21;
        dot.renderOrder = 21;
        scene.add(line, dot);
        ctx.pull = { line, dot, dispose: () => [mat, geom, dotGeo, dotMat].forEach((d) => d.dispose()) };
      }
      const y = ring.y + 0.004;
      ctx.pull.line.geometry.setFromPoints([new THREE.Vector3(ring.c.x - cx, y, ring.c.y - cz), new THREE.Vector3(p.x - cx, y, p.y - cz)]);
      ctx.pull.dot.position.set(p.x - cx, y, p.y - cz);
      ctx.dirty = true;
    };
    const hidePull = () => {
      if (!ctx.pull) return;
      scene.remove(ctx.pull.line, ctx.pull.dot);
      ctx.pull.dispose();
      ctx.pull = null;
      ctx.dirty = true;
    };
    const turnTo = (e, phase) => {
      const p = floorPoint(e);
      const ring = ctx.ring;
      if (!p || !ring) return;
      showPull(p);
      ringRef.current?.onRotate(snapFacing(p.x - ring.c.x, p.y - ring.c.y), phase);
    };
    const onDown = (e) => {
      if (e.pointerType === "touch") touches += 1;
      if (touches > 1) stopPress(); // 두 손가락: 확대 · 돌리기
      down = { x: e.clientX, y: e.clientY };
      const ring = ctx.ring;
      const p = ring ? floorPoint(e) : null;
      if (p && Math.abs(Math.hypot(p.x - ring.c.x, p.y - ring.c.y) - ring.r) < 0.45) {
        turning = e.pointerId;
        controls.enabled = false;
        el.setPointerCapture?.(e.pointerId);
        ringRef.current?.onRotate(null, "start");
        turnTo(e, "move");
        return;
      }
      // Shift + 끌기: 영역 고르기 (끌지 않고 누르면 아래 탭으로 더하기 · 빼기)
      if (e.shiftKey && areaRef.current) {
        const p = local(e);
        area = { pointerId: e.pointerId, x0: p.x, y0: p.y, x1: p.x, y1: p.y, moved: false };
        controls.enabled = false;
        el.setPointerCapture?.(e.pointerId);
        return;
      }
      // 사람을 누르면 화면 돌리기 대신 끌어 옮기기 (고른 사람을 누르면 고른 사람 모두)
      const id = dragRef.current && !(e.shiftKey || e.metaKey || e.ctrlKey) ? dancerAt(e) : null;
      const f = id ? ctx.figures.get(id) : null;
      const start = f ? planePoint(e, f.root.position.y) : null;
      if (!start) {
        armArea(e);
        return;
      }
      const sel = selectedRef.current;
      moving = { id, pointerId: e.pointerId, y: f.root.position.y, start, ids: sel?.has?.(id) ? [...sel] : [id], started: false };
      controls.enabled = false;
      el.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (pressTimer && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) stopPress();
      if (turning === e.pointerId) turnTo(e, "move");
      if (area?.pointerId === e.pointerId) {
        const p = local(e);
        area.x1 = p.x;
        area.y1 = p.y;
        if (!area.moved && Math.hypot(area.x1 - area.x0, area.y1 - area.y0) > 6) area.moved = true;
        if (area.moved) {
          disarm();
          box.hidden = false;
          box.style.left = `${Math.min(area.x0, area.x1)}px`;
          box.style.top = `${Math.min(area.y0, area.y1)}px`;
          box.style.width = `${Math.abs(area.x1 - area.x0)}px`;
          box.style.height = `${Math.abs(area.y1 - area.y0)}px`;
        }
        return;
      }
      if (moving?.pointerId !== e.pointerId) return;
      if (!moving.started) {
        if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 6) return;
        moving.started = true;
        if (!selectedRef.current?.has?.(moving.id)) onSelectRef.current?.(moving.id, false);
        dragRef.current?.onStart(moving.ids);
      }
      const p = planePoint(e, moving.y);
      if (p) dragRef.current?.onMove({ dx: p.x - moving.start.x, dy: p.y - moving.start.y }, moving.id, moving.ids);
    };
    const onUp = (e) => {
      if (e.pointerType === "touch") touches = Math.max(0, touches - 1);
      stopPress();
      if (area) {
        const a = area;
        area = null;
        box.hidden = true;
        disarm();
        controls.enabled = true;
        if (a.held && !a.moved) {
          down = null;
          return;
        }
        if (a.moved) {
          down = null;
          // 사람 허리 높이를 화면에 비춰 영역 안이면 고른다
          const x0 = Math.min(a.x0, a.x1);
          const x1 = Math.max(a.x0, a.x1);
          const y0 = Math.min(a.y0, a.y1);
          const y1 = Math.max(a.y0, a.y1);
          const w = host.clientWidth;
          const h = host.clientHeight;
          const ids = [];
          for (const [id, f] of ctx.figures) {
            if (!f.root.visible) continue;
            const v = f.root.position.clone().add(new THREE.Vector3(0, 0.9, 0)).project(camera);
            const sx = ((v.x + 1) / 2) * w;
            const sy = ((1 - v.y) / 2) * h;
            if (v.z < 1 && sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) ids.push(id);
          }
          areaRef.current?.(ids);
          return;
        }
      }
      if (moving) {
        const m = moving;
        moving = null;
        controls.enabled = true;
        if (m.started) {
          down = null;
          dragRef.current?.onEnd();
          return;
        }
      }
      if (turning != null) {
        turning = null;
        controls.enabled = true;
        down = null;
        hidePull();
        ringRef.current?.onRotate(null, "end");
        return;
      }
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      down = null;
      const ray = rayAt(e);
      const roots = [...ctx.figures.values()].map((f) => f.root);
      const hit = ray.intersectObjects(roots, true).find((h) => h.object.userData.dancerId);
      const hitId = hit ? hit.object.userData.dancerId : null;
      onSelectRef.current?.(hitId, e.shiftKey || e.metaKey || e.ctrlKey);
      // 숨은 기능: 같은 사람을 빠르게 5번 누르면 만취 시그니처 포즈 (4초)
      const now = performance.now();
      taps = hitId && taps?.id === hitId && now - taps.at < 450 ? { id: hitId, n: taps.n + 1, at: now } : { id: hitId, n: 1, at: now };
      if (hitId && taps.n >= 5) {
        taps = null;
        const f = ctx.figures.get(hitId);
        if (f && !f.cheers) {
          setCheers(f, true);
          ctx.dirty = true;
          cheersTimers.push(
            window.setTimeout(() => {
              setCheers(f, false);
              ctx.dirty = true;
            }, 4000),
          );
        }
      }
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
      stopPress();
      cheersTimers.forEach((t) => window.clearTimeout(t));
      hidePull();
      box.remove();
      armed.remove();
      host.classList.remove("fm3d--armed");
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
