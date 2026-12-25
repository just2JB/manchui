import * as THREE from "three";
import { curveAnchors, curvePointAt } from "../model/formationModel";
import { DEG, FLAT, disposeFigure, makeGhost, setNumber, setPose } from "./figure3d";

/** 동선 하나를 이루는 점 개수 */
const PATH_POINTS = 25;
/** 이보다 짧은 동선에는 휘기 손잡이를 달지 않는다 (m) */
const MIN_BEND_PATH = 0.75;

/** 저장 좌표의 동선 위 점들 */
const pathPoints = (from, to, bend) =>
  Array.from({ length: PATH_POINTS }, (_, i) => {
    const t = i / (PATH_POINTS - 1);
    return bend ? curvePointAt(from, to, bend, t) : { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  });

/** key 마다 하나씩 두고 다시 쓰는 물건들. 물건은 { root } 를 가진다 */
function makePool(group, drop) {
  const made = new Map();
  const used = new Set();
  const sweep = () => {
    for (const [key, one] of made) {
      if (used.has(key)) continue;
      group.remove(one.root);
      drop(one);
      made.delete(key);
    }
    used.clear();
  };
  return {
    take(key, make) {
      used.add(key);
      if (!made.has(key)) {
        made.set(key, make());
        group.add(made.get(key).root);
      }
      return made.get(key);
    },
    /** 지난번 치운 뒤로 안 쓴 것을 버린다 */
    sweep,
    roots: () => [...made.values()].map((one) => one.root),
  };
}

function makeLine(dashed) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(PATH_POINTS * 3), 3));
  const mat = dashed
    ? new THREE.LineDashedMaterial({ dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.8 })
    : new THREE.LineBasicMaterial({ transparent: true, opacity: 0.7 });
  return { root: new THREE.Line(geo, mat), dashed };
}

/**
 * 이전 대형(흐린 사람 + 실선) · 다음 대형(더 흐린 사람 + 점선) · 휘기 손잡이. 이동 중엔 매 프레임 바뀌므로
 * 새로 만들지 않고 자리만 고친다 (만들면 글자 캔버스 · 재질을 매번 새로 만들어 렉)
 */
export function makeTrails(geo) {
  const group = new THREE.Group();
  const dotGeo = new THREE.CircleGeometry(0.09, 20).applyMatrix4(FLAT);
  const edgeGeo = new THREE.RingGeometry(0.09, 0.125, 24).applyMatrix4(FLAT);
  const hitGeo = new THREE.CircleGeometry(0.26, 12).applyMatrix4(FLAT);
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const ghosts = makePool(group, disposeFigure);
  const lines = makePool(group, ({ root }) => {
    root.geometry.dispose();
    root.material.dispose();
  });
  const handles = makePool(group, ({ mat }) => mat.dispose());

  const makeHandle = () => {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(dotGeo, mat), new THREE.Mesh(edgeGeo, edgeMat), new THREE.Mesh(hitGeo, hitMat));
    for (const part of root.children) part.renderOrder = 15;
    return { root, mat };
  };

  const putGhost = (key, dancer, n, at, opacity, { cx, cz, heightAt }) => {
    const g = ghosts.take(key, () => makeGhost(geo, dancer, opacity));
    g.mat.color.set(dancer.color);
    setNumber(g, n, dancer.color);
    setPose(g, at.level || 0);
    g.root.position.set(at.x - cx, heightAt(at.x, at.y), at.y - cz);
    g.root.rotation.y = (at.facing || 0) * DEG;
  };

  const putLine = (key, color, { from, to, bend, y, dashed }, { cx, cz }) => {
    const { root } = lines.take(key, () => makeLine(dashed));
    const { position } = root.geometry.attributes;
    pathPoints(from, to, bend).forEach((p, i) => position.setXYZ(i, p.x - cx, y, p.y - cz));
    position.needsUpdate = true;
    root.geometry.computeBoundingSphere();
    if (dashed) root.computeLineDistances();
    root.material.color.set(color);
  };

  /** 동선 가운데(점 2개면 1/3 · 2/3) 바닥 위 둥근 점. 휜 동선은 사람 색으로 채운다 */
  const putHandles = (which, dancer, { from, to, bend }, { cx, cz }) => {
    if (Math.hypot(to.x - from.x, to.y - from.y) <= MIN_BEND_PATH) return;
    curveAnchors(from, to, bend).forEach((p, slot) => {
      const { root, mat } = handles.take(`${which}:${dancer.id}:${slot}`, makeHandle);
      root.userData.handle = { which, id: dancer.id, slot, bend: bend ?? null, a: from, b: to };
      root.position.set(p.x - cx, 0.035, p.y - cz);
      mat.color.set(bend ? dancer.color : 0x27272a);
    });
  };

  return {
    group,
    /**
     * positions: 지금 자리 · ghost · curves: 앞 대형과 거기서 온 동선 · next · nextCurves: 다음 대형과 갈 동선
     * nextFrom: 갈 동선이 출발하는 자리 (없으면 지금 자리) · bendable: 휘기 손잡이를 보일지
     */
    draw({ dancers, ghost, curves, next, nextFrom, nextCurves, bendable }, positions, stage) {
      dancers.forEach((dancer, i) => {
        const { id, color } = dancer;
        const now = positions[id];
        if (!now) return;
        const prev = ghost?.[id];
        if (prev) {
          const way = { from: prev, to: now, bend: curves?.[id], y: 0.02, dashed: false };
          putGhost(`prev:${id}`, dancer, i + 1, prev, 0.22, stage);
          putLine(`prev:${id}`, color, way, stage);
          if (bendable && curves !== null) putHandles("prev", dancer, way, stage);
        }
        const goal = next?.[id];
        if (goal) {
          const way = { from: nextFrom?.[id] ?? now, to: goal, bend: nextCurves?.[id], y: 0.025, dashed: true };
          putGhost(`next:${id}`, dancer, i + 1, goal, 0.14, stage);
          putLine(`next:${id}`, color, way, stage);
          if (bendable) putHandles("next", dancer, way, stage);
        }
      });
      for (const pool of [ghosts, lines, handles]) pool.sweep();
    },
    /** 누른 곳(raycaster)의 손잡이. 없으면 null */
    handleAt: (ray) => ray.intersectObjects(handles.roots(), true)[0]?.object.parent.userData.handle ?? null,
    dispose() {
      for (const pool of [ghosts, lines, handles]) pool.sweep();
      for (const d of [dotGeo, edgeGeo, hitGeo, edgeMat, hitMat]) d.dispose();
    },
  };
}
