import * as THREE from "three";
import { DEG, FLAT } from "./figure3d";

const clear = (junk) => junk.forEach((d) => d.dispose());

/** 반지름 r 인 원 · 45° 마다 점 · 손잡이 · 가운데에서 손잡이까지의 선 */
function makeWheel(r) {
  const group = new THREE.Group();
  const junk = [];
  const white = (opacity) => ({ color: 0xffffff, transparent: true, opacity, depthTest: false });
  const add = (o) => {
    o.renderOrder = 20;
    junk.push(o.geometry, o.material);
    group.add(o);
    return o;
  };
  const flat = (geometry, opacity) => add(new THREE.Mesh(geometry.applyMatrix4(FLAT), new THREE.MeshBasicMaterial(white(opacity))));

  flat(new THREE.RingGeometry(r - 0.03, r + 0.03, 64), 0.85);
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4;
    flat(new THREE.CircleGeometry(0.06, 16), 0.6).position.set(Math.sin(a) * r, 0.001, Math.cos(a) * r);
  }
  // 손잡이와 선은 0° 에 그려 두고 돌린다
  const knob = flat(new THREE.CircleGeometry(0.17, 24), 1);
  knob.geometry.translate(0, 0.002, r);
  const ends = [new THREE.Vector3(0, 0.002, 0), new THREE.Vector3(0, 0.002, r)];
  const spoke = add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ends), new THREE.LineBasicMaterial(white(0.6))));
  return { group, r, knob, spoke, junk };
}

/** 원을 잡는 동안 가운데에서 손가락 자리까지 잇는 선 + 점 */
function makePull() {
  const group = new THREE.Group();
  const ends = [new THREE.Vector3(), new THREE.Vector3()];
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ends),
    new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false }),
  );
  const dot = new THREE.Mesh(
    new THREE.RingGeometry(0.09, 0.15, 24).applyMatrix4(FLAT),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }),
  );
  line.frustumCulled = false;
  for (const o of [line, dot]) o.renderOrder = 21;
  group.add(line, dot);
  return { group, line, dot, junk: [line.geometry, line.material, dot.geometry, dot.material] };
}

/** 방향 정하는 원: 고른 사람들 가운데에 놓고, 손잡이를 돌려 8방향 */
export function makeFacingWheel(scene) {
  let spot = null;
  let wheel = null;
  let pull = null;

  const hide = () => {
    spot = null;
    if (!wheel) return;
    scene.remove(wheel.group);
    clear(wheel.junk);
    wheel = null;
  };
  const letGo = () => {
    if (!pull) return;
    scene.remove(pull.group);
    clear(pull.junk);
    pull = null;
  };

  return {
    /** 원의 가운데(저장 좌표) c · 반지름 r · 높이 y. 없으면 null */
    get spot() {
      return spot;
    },
    /** pts: 고른 사람들의 자리 · facing: 지금 방향 (제각각이면 null) */
    show(pts, facing, { cx, cz, heightAt }) {
      const c = { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
      const r = Math.max(0.9, ...pts.map((p) => Math.hypot(p.x - c.x, p.y - c.y) + 0.6));
      const y = Math.max(...pts.map((p) => heightAt(p.x, p.y))) + 0.03;
      // 크기가 그대로면 도형은 두고 자리만 옮긴다
      if (!wheel || Math.abs(wheel.r - r) > 1e-4) {
        hide();
        wheel = makeWheel(r);
        scene.add(wheel.group);
      }
      wheel.group.position.set(c.x - cx, y, c.y - cz);
      wheel.knob.rotation.y = (facing ?? 0) * DEG;
      wheel.spoke.rotation.y = wheel.knob.rotation.y;
      wheel.knob.material.opacity = facing == null ? 0.5 : 1;
      spot = { c, r, y };
    },
    hide,
    /** 손가락 자리(저장 좌표)까지 잇는다 */
    pullTo(p, { cx, cz }) {
      if (!spot) {
        letGo();
        return;
      }
      if (!pull) {
        pull = makePull();
        scene.add(pull.group);
      }
      const y = spot.y + 0.004;
      const { position } = pull.line.geometry.attributes;
      position.setXYZ(0, spot.c.x - cx, y, spot.c.y - cz);
      position.setXYZ(1, p.x - cx, y, p.y - cz);
      position.needsUpdate = true;
      pull.dot.position.set(p.x - cx, y, p.y - cz);
    },
    letGo,
    dispose() {
      letGo();
      hide();
    },
  };
}
