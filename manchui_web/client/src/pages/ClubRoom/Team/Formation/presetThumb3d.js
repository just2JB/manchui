import * as THREE from "three";
import { makeFigure, makeGeometry, setPose } from "./figure3d";

/**
 * 프리셋 칸 미리보기 (3D 보기일 때): 관객 쪽에서 조금 위로 본 사람 모양 그림.
 * 렌더러 하나로 그려 이미지(dataURL)로 돌려준다. 같은 배치는 다시 그리지 않는다.
 * WebGL 을 못 쓰면 null.
 */

const SIZE = 168;
const PITCH = 28 * (Math.PI / 180);
const FIGURE = { id: "thumb", color: "#9a9a9a", name: "" };

let ctx = null;
let failed = false;
const cache = new Map();

function setup() {
  if (ctx || failed) return ctx;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x303036, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(3, 8, 10);
    scene.add(sun);
    const floorMat = new THREE.MeshBasicMaterial({ color: 0x808080, transparent: true, opacity: 0.22, depthWrite: false });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    ctx = { renderer, scene, camera, floor, geo: makeGeometry(), figures: [] };
  } catch {
    failed = true;
  }
  return ctx;
}

/** 필요한 만큼 사람을 꺼내 쓰고 남는 사람은 숨긴다 */
function figuresFor(n) {
  while (ctx.figures.length < n) {
    const f = makeFigure(ctx.geo, FIGURE);
    f.label.visible = false;
    f.numMat.visible = false;
    setPose(f, 0);
    ctx.scene.add(f.root);
    ctx.figures.push(f);
  }
  ctx.figures.forEach((f, i) => {
    f.root.visible = i < n;
  });
  return ctx.figures;
}

/** 사람들이 다 들어오게 카메라 거리 · 가운데를 맞춘다 (두 번 다듬기) */
function fitCamera(camera, box) {
  const corners = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
  const target = box.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  let dist = radius / Math.sin((camera.fov * Math.PI) / 360);
  for (let k = 0; k < 3; k += 1) {
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const c of corners) {
      const p = c.clone().project(camera);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    const extent = Math.max(x1 - x0, y1 - y0) / 2;
    // 화면 가운데로: NDC 가운데만큼 옮기고, 92% 를 채우게 거리 조절
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const halfH = dist * Math.tan((camera.fov * Math.PI) / 360);
    target.addScaledVector(right, ((x0 + x1) / 2) * halfH).addScaledVector(up, ((y0 + y1) / 2) * halfH);
    dist *= extent / 0.92;
  }
  camera.position.copy(target).addScaledVector(dir, dist);
  camera.lookAt(target);
}

/** spots: 무대 좌표 [{x, y}] (y 가 클수록 관객 쪽) → 이미지 dataURL */
export function presetThumb3d(spots) {
  if (!spots?.length) return null;
  const key = spots.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(";");
  if (cache.has(key)) return cache.get(key);
  if (!setup()) return null;
  const cx = spots.reduce((s, p) => s + p.x, 0) / spots.length;
  const cz = spots.reduce((s, p) => s + p.y, 0) / spots.length;
  const figures = figuresFor(spots.length);
  const box = new THREE.Box3();
  spots.forEach((p, i) => {
    const { root } = figures[i];
    root.position.set(p.x - cx, 0, p.y - cz);
    root.rotation.y = 0;
    box.expandByPoint(new THREE.Vector3(p.x - cx - 0.3, 0, p.y - cz - 0.3));
    box.expandByPoint(new THREE.Vector3(p.x - cx + 0.3, 1.75, p.y - cz + 0.3));
  });
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  ctx.floor.scale.set(size.x + 0.6, size.z + 0.6, 1);
  ctx.floor.position.set(mid.x, 0, mid.z);
  fitCamera(ctx.camera, box);
  ctx.renderer.render(ctx.scene, ctx.camera);
  const url = ctx.renderer.domElement.toDataURL("image/png");
  cache.set(key, url);
  return url;
}
