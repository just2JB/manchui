import * as THREE from "three";
import { distanceMarks, floorHeightAt, gridXs, gridYs, markObject, stageOutline, stageShape } from "../model/formationModel";
import { DEG, FLAT, labelTexture } from "./figure3d";
import { t } from "../model/i18n";

/** 무대 아래 공간이 있을 때 무대 높이 (m) */
const STAGE_H = 0.8;
/** 바닥 테이프: 2D 그림과 같은 크기 · 굵기 (m) */
const TAPE = 0.17;
const TAPE_W = 0.045;

/** 자리 → 바닥 높이: 무대 위 0, 무대 아래 공간 -drop (테두리 위는 무대로) */
function groundOf(outline, drop) {
  const inside = (x, y) => {
    let hit = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
      const a = outline[i];
      const c = outline[j];
      if (a.y > y !== c.y > y && x < ((c.x - a.x) * (y - a.y)) / (c.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };
  const onStage = (x, y) => inside(x, y) || inside(x + 0.001, y + 0.001) || inside(x - 0.001, y - 0.001);
  return (x, y) => (drop && !onStage(x, y) ? -drop : 0);
}

/** 칸 선의 두 끝점들. 높이가 맞게 무대 가장자리에서 끊어 조각마다 그 자리 바닥에 놓는다 */
function gridLines(stage, { bounds: b, thrust: st, width, depth }, ground) {
  const points = [];
  const seg = (x0, y0, x1, y1) => {
    const h = ground((x0 + x1) / 2, (y0 + y1) / 2) + 0.003;
    points.push(x0 - width / 2, h, y0 - depth / 2, x1 - width / 2, h, y1 - depth / 2);
  };
  const cuts = (list, lo, hi) => [...new Set([lo, ...list, hi].map((v) => Math.min(hi, Math.max(lo, v))))].sort((p, q) => p - q);
  // 무대 설정의 한 칸 (가운데 · 앞 가장자리에서 시작)
  const gx = gridXs(stage, b.x0 - 1e-3, b.x1 + 1e-3);
  const gy = gridYs(stage, b.y0 - 1e-3, b.y1 + 1e-3);
  const xs = cuts([...gx, 0, width, ...(st ? [st.x, st.x + st.width] : [])], b.x0, b.x1);
  const ys = cuts([...gy, 0, depth, ...(st ? [depth + st.depth] : [])], b.y0, b.y1);
  for (const x of gx) for (let k = 1; k < ys.length; k += 1) seg(x, ys[k - 1], x, ys[k]);
  for (const y of gy) for (let k = 1; k < xs.length; k += 1) seg(xs[k - 1], y, xs[k], y);
  return points;
}

/** 마킹(바닥 테이프) · 사물(큐브 · 계단 · 단상 · 기둥) 하나 */
function buildMark(m, keep) {
  const group = new THREE.Group();
  group.rotation.y = -(m.rot || 0) * DEG;
  const mat = keep(new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.7 }));
  const put = (geometry, x, y, z) => {
    const o = new THREE.Mesh(keep(geometry), mat);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    group.add(o);
    return o;
  };
  const solid = (geometry, y, z = 0) => {
    put(geometry, 0, y, z).castShadow = true;
  };
  const tape = (w, d, z = 0, spin = 0) => {
    put(new THREE.BoxGeometry(w, 0.004, d), 0, 0.006, z).rotation.y = spin;
  };

  const obj = markObject(m);
  if (obj?.round) {
    solid(new THREE.CylinderGeometry(obj.w / 2, obj.w / 2, obj.h, 28), obj.h / 2);
  } else if (obj?.steps) {
    // 앞(+Z)이 첫 칸, 뒤로 갈수록 높게
    const step = obj.d / obj.steps;
    for (let i = 0; i < obj.steps; i += 1) {
      const h = (obj.h * (i + 1)) / obj.steps;
      solid(new THREE.BoxGeometry(obj.w, h, step), h / 2, obj.d / 2 - (i + 0.5) * step);
    }
  } else if (obj) {
    solid(new THREE.BoxGeometry(obj.w, obj.h, obj.d), obj.h / 2);
  } else if (m.shape === "dot") {
    tape(0.14, 0.14);
  } else if (m.shape === "line") {
    tape(TAPE * 2.8, TAPE_W);
  } else if (m.shape === "plus") {
    tape(TAPE * 2, TAPE_W);
    tape(TAPE_W, TAPE * 2);
  } else if (m.shape === "x") {
    // X 자는 45° 돌린 +자
    tape(TAPE * 2.8, TAPE_W, 0, Math.PI / 4);
    tape(TAPE_W, TAPE * 2.8, 0, Math.PI / 4);
  } else {
    // T 자: 가로 막대가 무대 뒤쪽
    tape(TAPE * 2, TAPE_W, -TAPE);
    tape(TAPE_W, TAPE * 2);
  }
  return group;
}

/** 무대 숫자 자리: 바닥 테이프처럼 앞 · 왼쪽 가장자리 안쪽 (2D 와 같은 자리) */
function numberSpots(stage, { thrust: st, depth }) {
  const frontAt = (x) => (st && x >= st.x - 1e-6 && x <= st.x + st.width + 1e-6 ? depth + st.depth : depth);
  const { xs, ys } = distanceMarks(stage);
  return [
    ...xs.map(({ x, label }) => ({ x, y: frontAt(x) - 0.2, label })),
    ...ys.map(({ y, label }) => ({ x: 0.22, y, label })),
  ];
}

/**
 * 무대 바닥 · 칸 · 마킹 · 숫자 · 관객 글자.
 * cx · cz: 무대 가운데 (저장 좌표) · heightAt: 그 자리에 사람 · 원이 설 높이 · size: 가로 · 세로 중 긴 쪽
 */
export function buildStage(stage) {
  const shape = stageShape(stage);
  const { bounds: b, floor } = shape;
  const cx = shape.width / 2;
  const cz = shape.depth / 2;
  const outline = stageOutline(shape);
  // 무대 아래 공간이 있으면 무대를 STAGE_H 만큼 올린다 (무대 위 0, 아래 -STAGE_H)
  const drop = floor ? STAGE_H : 0;
  const ground = groundOf(outline, drop);

  const group = new THREE.Group();
  const trash = [];
  const keep = (one) => {
    trash.push(one);
    return one;
  };
  const add = (geometry, material) => {
    const o = new THREE.Mesh(keep(geometry.applyMatrix4(FLAT)), keep(material));
    group.add(o);
    return o;
  };
  const segments = (points, color) => {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    group.add(new THREE.LineSegments(g, keep(new THREE.LineBasicMaterial({ color }))));
  };

  if (floor) {
    const plane = add(
      new THREE.PlaneGeometry(floor.x1 - floor.x0, floor.y1 - floor.y0),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 1 }),
    );
    plane.position.set((floor.x0 + floor.x1) / 2 - cx, -drop - 0.002, (floor.y0 + floor.y1) / 2 - cz);
    plane.receiveShadow = true;
  }

  // 본무대 + 돌출 무대: 두께 있는 판 (아래 공간이 있으면 그 바닥까지)
  const thick = drop || 0.25;
  const slab = add(
    new THREE.ExtrudeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x - cx, -(p.y - cz)))), {
      depth: thick,
      bevelEnabled: false,
    }),
    new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.9 }),
  );
  slab.position.y = -thick;
  slab.receiveShadow = true;

  segments(gridLines(stage, shape, ground), 0x3a3a40);
  segments([0, 0.004, -cz, 0, 0.004, cz], 0x6b6b73); // 가운데 세로선

  for (const m of stage.marks ?? []) {
    const mark = buildMark(m, keep);
    mark.position.set(m.x - cx, ground(m.x, m.y), m.y - cz);
    group.add(mark);
  }

  for (const { x, y, label } of numberSpots(stage, shape)) {
    const { texture, aspect } = labelTexture(String(label));
    const look = { map: keep(texture), transparent: true, opacity: 0.75, depthWrite: false };
    add(new THREE.PlaneGeometry(0.34 * aspect, 0.34), new THREE.MeshBasicMaterial(look)).position.set(x - cx, 0.006, y - cz);
  }

  const { texture, aspect } = labelTexture(t("관객"));
  const audience = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(texture), transparent: true, opacity: 0.7 })));
  audience.scale.set(0.4 * aspect, 0.4, 1);
  audience.position.set(0, 0.25 - drop, b.y1 - cz + 1);
  group.add(audience);

  return {
    group,
    cx,
    cz,
    heightAt: (x, y) => ground(x, y) + floorHeightAt(stage.marks, x, y),
    size: Math.max(b.x1 - b.x0, b.y1 - b.y0),
    dispose: () => trash.forEach((d) => d.dispose()),
  };
}
