import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { placePanel } from "../model/placePanel";
import { makeFacingWheel } from "./facingWheel";
import { DEG, disposeFigure, makeFigure, makeGeometry, setCheers, setLabel, setNumber, setPose } from "./figure3d";
import { buildStage } from "./stageMesh";
import { makeTrails } from "./trails";

/** 사람 키에 이름까지 (m): 설정 창이 가리지 않을 높이 */
const TALL = 1.9;
/** 영역으로 고를 때 보는 높이: 허리 (m) */
const WAIST = 0.9;

function makeLights() {
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(4, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
  return [new THREE.HemisphereLight(0xffffff, 0x303036, 1.6), sun];
}

function makeControls(camera, canvas) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minDistance = 2;
  controls.maxDistance = 80;
  controls.target.set(0, 0.6, 0);
  return controls;
}

/**
 * 3D 무대 한 장면 (three.js). 화면 컴포넌트와 떼어 두고, 값이 바뀔 때만 그린다.
 * 좌표: 저장 좌표 x → X, y(뒤 0 → 앞 depth) → Z(+ 가 관객 쪽). 무대 가운데가 원점.
 * getPanel: 방향 원을 따라다닐 설정 창. 3D 를 못 쓰는 기기면 null 을 돌려준다
 */
export function createScene(host, getPanel) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // 카메라만 돌 때는 그림자를 다시 만들지 않는다
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.add(...makeLights());
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  const controls = makeControls(camera, canvas);

  const geo = makeGeometry();
  const trails = makeTrails(geo);
  scene.add(trails.group);
  const wheel = makeFacingWheel(scene);
  const figures = new Map();
  let stage = null;

  /* ───────── 그리기 ───────── */

  let dirty = true;
  const redraw = () => {
    dirty = true;
  };
  /** 사람 · 무대가 바뀌었다: 그림자도 다시 */
  const redrawAll = () => {
    renderer.shadowMap.needsUpdate = true;
    redraw();
  };
  controls.addEventListener("change", redraw);

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    redraw();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  /** 3D 자리 → 화면 자리 (host 기준 px) */
  const project = (x, y, z) => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight, front: v.z < 1 };
  };

  /** 방향 원 둘레 + 사람 키 높이까지의 화면 범위 */
  const ringBox = () => {
    if (!wheel.spot) return null;
    const { c, r, y } = wheel.spot;
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      for (const up of [0, TALL]) {
        const p = project(c.x - stage.cx + Math.sin(a) * r, y + up, c.y - stage.cz + Math.cos(a) * r);
        box.x0 = Math.min(box.x0, p.x);
        box.x1 = Math.max(box.x1, p.x);
        box.y0 = Math.min(box.y0, p.y);
        box.y1 = Math.max(box.y1, p.y);
      }
    }
    return box;
  };

  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const moved = controls.update();
    if (!moved && !dirty) return;
    dirty = false;
    renderer.render(scene, camera);
    const panel = getPanel();
    if (panel) placePanel(panel, host, ringBox());
  };
  loop();

  /* ───────── 누른 자리 찾기 ───────── */

  const rayAt = (e) => {
    const r = canvas.getBoundingClientRect();
    const at = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(at, camera);
    return ray;
  };

  return {
    canvas,

    /* ───────── 값 넣기 ───────── */

    /** 카메라는 처음 한 번만 무대가 다 보이는 자리로 (무대를 바꿔도 보던 쪽 그대로) */
    setStage(spec) {
      const first = !stage;
      if (stage) {
        scene.remove(stage.group);
        stage.dispose();
      }
      stage = buildStage(spec);
      scene.add(stage.group);
      if (first) {
        camera.position.set(0, stage.size * 0.75 + 2, stage.size * 0.95 + 3);
        controls.update();
      }
      redrawAll();
    },

    /** 사람들의 모습: 색 · 이름 · 번호 · 고름 표시. 자리(positions)가 없는 사람은 세우지 않는다 */
    setPeople(dancers, positions, selectedIds) {
      const here = new Set();
      dancers.forEach((dancer, i) => {
        if (!positions[dancer.id]) return;
        here.add(dancer.id);
        let f = figures.get(dancer.id);
        if (!f) {
          f = makeFigure(geo, dancer);
          figures.set(dancer.id, f);
          scene.add(f.root);
        }
        f.mat.color.set(dancer.color);
        setLabel(f, dancer.name);
        setNumber(f, i + 1, dancer.color);
        f.ring.visible = Boolean(selectedIds?.has?.(dancer.id));
      });
      for (const [id, f] of figures) {
        if (here.has(id)) continue;
        scene.remove(f.root);
        disposeFigure(f);
        figures.delete(id);
      }
      redrawAll();
    },

    /** 사람들의 자리 · 자세 (재생 중에는 프레임마다). 단상 · 계단 · 큐브 위에 있으면 그 높이에 선다 */
    placePeople(positions) {
      for (const [id, f] of figures) {
        const p = positions[id];
        if (!p) continue;
        setPose(f, p.level || 0);
        f.root.position.set(p.x - stage.cx, stage.heightAt(p.x, p.y), p.y - stage.cz);
        f.root.rotation.y = (p.facing || 0) * DEG;
      }
      redrawAll();
    },

    /** 앞 · 다음 대형과 동선 (trails.js 의 draw) */
    setTrails(ways, positions) {
      trails.draw(ways, positions, stage);
      redraw();
    },

    /** 방향 정하는 원을 고른 사람들(ids) 가운데에. 아무도 없으면 치운다 */
    setRing(ids, facing, positions) {
      const pts = ids.map((id) => positions[id]).filter(Boolean);
      if (pts.length > 0) wheel.show(pts, facing, stage);
      else wheel.hide();
      redraw();
    },

    /** 방향 원을 잡는 동안의 손가락 자리. 놓으면 null */
    setPull(p) {
      if (p) wheel.pullTo(p, stage);
      else wheel.letGo();
      redraw();
    },

    /** 숨은 기능의 자세 */
    setCheers(id, on) {
      const f = figures.get(id);
      if (!f) return;
      setCheers(f, on);
      redrawAll();
    },
    isCheering: (id) => Boolean(figures.get(id)?.cheers),

    /** 다른 손짓을 하는 동안 화면 돌리기 · 확대를 멈춘다 */
    lockView(locked) {
      controls.enabled = !locked;
    },

    /* ───────── 누른 자리 찾기 ───────── */

    get ringSpot() {
      return wheel.spot;
    },
    /** 높이 y 인 바닥에서 누른 점 (저장 좌표) */
    floorAt(e, y) {
      const hit = rayAt(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
      return hit && { x: hit.x + stage.cx, y: hit.z + stage.cz };
    },
    handleAt: (e) => trails.handleAt(rayAt(e)),
    dancerAt(e) {
      const hits = rayAt(e).intersectObjects([...figures.values()].map((f) => f.root), true);
      return hits.find((h) => h.object.userData.dancerId)?.object.userData.dancerId ?? null;
    },
    heightOf: (id) => figures.get(id)?.root.position.y ?? 0,
    /** 화면 네모 안 사람들 (허리 높이 기준) */
    dancersIn({ x, y, w, h }) {
      const inside = ({ root }) => {
        const p = project(root.position.x, root.position.y + WAIST, root.position.z);
        return p.front && p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
      };
      return [...figures].filter(([, f]) => inside(f)).map(([id]) => id);
    },

    dispose() {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      controls.dispose();
      wheel.dispose();
      trails.dispose();
      for (const f of figures.values()) disposeFigure(f);
      stage?.dispose();
      for (const g of Object.values(geo)) g.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
