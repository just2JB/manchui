import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { floorHeightAt, markObject, stageOutline, stageShape } from "./formationModel";

/**
 * 3D 보기: 무대 위 인원을 사람 모양으로 세워 본다 (드래그로 돌려 보기, 휠 · 두 손가락으로 확대).
 * 좌표: 저장 좌표 x → X, y(뒤 0 → 앞 depth) → Z(+ 가 관객 쪽). 무대 가운데가 원점.
 * positions[id] = { x, y, facing?(도, 0 = 관객 쪽, 시계 방향), level?(0 서기 · 1 숙이기 · 2 앉기, 이동 중엔 소수) }
 */

const THIGH = 0.45;
const SHIN = 0.45;
const DEG = Math.PI / 180;

/** 몸 높이 → 무릎 굽힘 · 상체 숙임 (라디안). 0~2 사이 값은 이어서 */
function poseFor(level) {
  const l = Math.min(2, Math.max(0, level || 0));
  const knee = l <= 1 ? l * 35 : 35 + (l - 1) * 40;
  const lean = l <= 1 ? l * 45 : 45 - (l - 1) * 20;
  return { knee: knee * DEG, lean: lean * DEG };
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
  const hips = new THREE.Group();
  root.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);
  const body = mesh(geo.torso);
  body.position.y = 0.3;
  torso.add(body);
  const head = mesh(geo.head);
  head.position.y = 0.8;
  torso.add(head);
  // 얼굴 쪽 표시 (보는 방향)
  const visor = mesh(geo.visor, dark);
  visor.position.set(0, 0.82, 0.095);
  torso.add(visor);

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
    knee.add(foot);
    hip.add(knee);
    hips.add(hip);
    return { hip, knee, foot };
  });

  const ring = new THREE.Mesh(geo.ring, geo.ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  ring.visible = false;
  root.add(ring);

  const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  label.renderOrder = 10;
  root.add(label);

  const figure = { root, hips, torso, arms, legs, ring, label, mat, dark, name: null, level: null };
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

function setPose(figure, level) {
  if (figure.level === level) return;
  figure.level = level;
  const { knee, lean } = poseFor(level);
  const hipY = (THIGH + SHIN) * Math.cos(knee);
  figure.hips.position.y = hipY;
  figure.torso.rotation.x = lean;
  for (const leg of figure.legs) {
    leg.hip.rotation.x = -knee;
    leg.knee.rotation.x = 2 * knee;
    leg.foot.rotation.x = -knee;
  }
  for (const arm of figure.arms) {
    // 숙여도 팔은 아래로 늘어지게
    arm.shoulder.rotation.x = -lean * 0.85;
    arm.elbow.rotation.x = -0.15 - level * 0.2;
  }
  // 이름은 머리 위
  const headTop = hipY + Math.cos(lean) * 0.92;
  figure.label.position.set(0, headTop + 0.3, 0);
}

function disposeFigure(figure) {
  figure.mat.dispose();
  figure.dark.dispose();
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

  // 무대 아래 공간 (있으면): 한 단 낮은 바닥
  if (shape.floor) {
    const f = shape.floor;
    const plane = keep(
      new THREE.Mesh(
        new THREE.PlaneGeometry(f.x1 - f.x0, f.y1 - f.y0),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 1 }),
      ),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set((f.x0 + f.x1) / 2 - cx, -0.002, (f.y0 + f.y1) / 2 - cz);
    plane.receiveShadow = true;
    group.add(plane);
  }

  // 본무대 + 돌출 무대: 두께 있는 판
  const outline = stageOutline(shape);
  const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x - cx, -(p.y - cz))));
  const THICK = 0.25;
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
  const pts = [];
  for (let x = Math.ceil(b.x0); x <= Math.floor(b.x1); x += 1) {
    pts.push(x - cx, 0.003, b.y0 - cz, x - cx, 0.003, b.y1 - cz);
  }
  for (let y = Math.ceil(b.y0); y <= Math.floor(b.y1); y += 1) {
    pts.push(b.x0 - cx, 0.003, y - cz, b.x1 - cx, 0.003, y - cz);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  group.add(keep(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x3a3a40 }))));

  // 가운데 세로선
  const midGeo = new THREE.BufferGeometry();
  midGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.004, b.y0 - cz, 0, 0.004, b.y1 - cz], 3));
  group.add(keep(new THREE.LineSegments(midGeo, new THREE.LineBasicMaterial({ color: 0x6b6b73 }))));

  // 마킹(바닥 테이프) · 사물(큐브 · 계단 · 단상 · 기둥)
  for (const m of stage.marks ?? []) {
    const g = new THREE.Group();
    g.position.set(m.x - cx, 0, m.y - cz);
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
  aud.position.set(0, 0.25, b.y1 - cz + 1);
  group.add(aud);

  return { group, cx, cz, size: Math.max(b.x1 - b.x0, b.y1 - b.y0), dispose: () => disposables.forEach((d) => d.dispose()) };
}

const Formation3D = ({ stage, dancers, positions, selectedIds, flipped = false, onSelect }) => {
  const hostRef = useRef(null);
  const ctxRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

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
      visor: new THREE.BoxGeometry(0.12, 0.04, 0.04),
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
      }
    };
    controls.addEventListener("change", () => {
      ctx.dirty = true;
    });
    loop();

    // 탭(끌지 않고 누르기)으로 사람 고르기
    const el = renderer.domElement;
    let down = null;
    const onDown = (e) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      down = null;
      const rect = el.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1),
        camera,
      );
      const roots = [...ctx.figures.values()].map((f) => f.root);
      const hit = ray.intersectObjects(roots, true).find((h) => h.object.userData.dancerId);
      onSelectRef.current?.(hit ? hit.object.userData.dancerId : null, e.shiftKey || e.metaKey || e.ctrlKey);
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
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
    const marks = JSON.parse(stageKey).marks ?? [];
    const alive = new Set();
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
      setPose(f, p.level || 0);
      // 단상 · 계단 · 큐브 위에 있으면 그 높이에 선다
      f.root.position.set(p.x - cx, floorHeightAt(marks, p.x, p.y), p.y - cz);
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

  return (
    <div className="fm3d" ref={hostRef}>
      {failed ? <p className="fm3d__fail">이 기기에서는 3D 보기를 쓸 수 없어요</p> : null}
    </div>
  );
};

export default Formation3D;
