import * as THREE from "three";

/**
 * 3D 사람 모양 (3D 보기 · 프리셋 3D 미리보기가 같이 쓴다).
 * 앞(보는 쪽) = +Z. level: 0 서기 · 1 숙이기 · 2 앉기 · 3 눕기 (소수면 사이 자세)
 */

export const THIGH = 0.45;
export const SHIN = 0.45;
export const DEG = Math.PI / 180;
/** 세워 그린 도형을 바닥에 눕힌다 */
export const FLAT = new THREE.Matrix4().makeRotationX(-Math.PI / 2);

/** 몸 높이 → 무릎 굽힘 · 상체 숙임 (라디안). 0~2 사이 값은 이어서 */
function poseFor(level) {
  const l = Math.min(3, Math.max(0, level || 0));
  // 2 → 3: 앉은 자세에서 다리 펴며 뒤로 눕는다 (lie: 0 → 1)
  const lie = Math.max(0, l - 2);
  const knee = l <= 1 ? l * 35 : l <= 2 ? 35 + (l - 1) * 40 : 75 * (1 - lie);
  const lean = l <= 1 ? l * 45 : l <= 2 ? 45 - (l - 1) * 20 : 25 * (1 - lie);
  return { knee: knee * DEG, lean: lean * DEG, lie };
}

export function labelTexture(text) {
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
export function makeFigure(geo, dancer) {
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
  // 누르기 쉽게: 몸을 감싼 안 보이는 기둥 (다리 사이 · 팔 옆을 눌러도 그 사람)
  const hit = mesh(geo.hit);
  hit.visible = false;
  hit.castShadow = false;
  hit.position.y = 0.88;
  tilt.add(hit);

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

export function setLabel(figure, name) {
  if (figure.name === name) return;
  figure.name = name;
  figure.label.material.map?.dispose();
  const { texture, aspect } = labelTexture(name || "");
  figure.label.material.map = texture;
  figure.label.material.needsUpdate = true;
  figure.label.scale.set(0.26 * aspect, 0.26, 1);
}

export function setNumber(figure, n, color) {
  const key = `${n}${color}`;
  if (figure.num === key) return;
  figure.num = key;
  const ink = numberInk(color);
  figure.numMat.map?.dispose();
  figure.numMat.map = textTexture(String(n), ink);
  figure.numMat.needsUpdate = true;
}

export function setPose(figure, level) {
  if (figure.level === level) return;
  figure.level = level;
  const { knee, lean, lie } = poseFor(level);
  const hipY = (THIGH + SHIN) * Math.cos(knee);
  figure.hips.position.y = hipY;
  // 눕기: 몸 전체를 뒤로 눕혀 등을 바닥에, 발은 보는 쪽으로. 엉덩이가 제자리에 오게 민다
  figure.tilt.rotation.x = (-Math.PI / 2) * lie;
  figure.tilt.position.set(0, 0.15 * lie, hipY * lie);
  for (const leg of figure.legs) {
    leg.hip.rotation.x = -knee;
    leg.knee.rotation.x = 2 * knee;
    leg.foot.rotation.x = -knee;
  }
  figure.armPose = { lean, lie, level };
  setArms(figure);
  // 이름은 머리 위
  const headTop = hipY + Math.cos(lean) * 0.92;
  figure.label.position.set(0, (headTop + 0.3) * (1 - lie) + 0.7 * lie, -0.9 * lie);
}

/** 이전 · 다음 대형 자리에 세우는 흐린 사람 (고를 수 없고 이름 없음) */
export function makeGhost(geo, dancer, opacity) {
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

/** 팔: 보통은 아래로 늘어지게, 만취 포즈면 한 팔을 들어 손이 입 위로 (몸통 기준이라 모든 몸 높이에서) */
const X_AXIS = new THREE.Vector3(1, 0, 0);
const TWIST_LEFT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

function setArms(figure) {
  const { lean = 0, lie = 0, level = 0 } = figure.armPose ?? {};
  // 마실 때는 다리는 그대로, 윗몸은 곧게 세워 왼쪽으로 완전히 돌려 오른쪽 옆구리가 보는 쪽으로 · 뒤로 젖힌다
  figure.torso.rotation.set(figure.cheers ? 0 : lean, 0, 0);
  if (figure.cheers) {
    figure.torso.quaternion.multiply(TWIST_LEFT).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, -0.4 * (1 - lie)));
  }
  figure.arms.forEach((arm, i) => {
    if (figure.cheers && i === 0) {
      // 오른팔을 앞 위로 들고 팔꿈치를 굽혀 손이 입 위로
      arm.shoulder.rotation.set(-2.1, 0.9, -0.2);
      arm.elbow.rotation.set(-1.35, 0, 0);
      return;
    }
    // 숙여도 팔은 아래로 늘어지게
    arm.shoulder.rotation.set(figure.cheers ? 0 : -lean * 0.85, 0, (i === 0 ? -1 : 1) * 0.12);
    arm.elbow.rotation.set((-0.15 - Math.min(level, 2) * 0.2) * (1 - lie) - 0.05 * lie, 0, 0);
  });
}

/** 만취 시그니처 포즈 (숨은 기능): 몸을 왼쪽으로 돌려 한 팔을 들고 입에 붓는 시늉 */
export function setCheers(figure, on) {
  figure.cheers = on;
  setArms(figure);
}

export function disposeFigure(figure) {
  figure.mat.dispose();
  figure.dark.dispose();
  figure.numMat.map?.dispose();
  figure.numMat.dispose();
  figure.label.material.map?.dispose();
  figure.label.material.dispose();
}

/** 사람 모양에 쓰는 도형 (한 번 만들어 여러 사람이 같이 쓴다) */
export function makeGeometry() {
  return {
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
    hit: new THREE.CylinderGeometry(0.3, 0.3, 1.76, 12),
  };
}
