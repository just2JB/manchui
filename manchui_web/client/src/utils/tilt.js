/**
 * 폰을 기울인 정도. 들고 있는 자세가 가운데(0)이고, 자세를 바꾸면 천천히 따라온다.
 * x: 오른쪽으로 기울이면 +, y: 윗부분을 뒤로 눕히면 + (-1~1). on: 값이 오고 있는지
 */
export const tilt = { x: 0, y: 0, on: false };

/** 이만큼 기울이면 끝까지 (도) */
const REACH = 22;
const clamp = (v) => Math.min(1, Math.max(-1, v));
const rad = Math.PI / 180;
let rest = null;
let users = 0;

const onTurn = ({ beta, gamma }) => {
  if (beta === null || gamma === null) return;
  // 화면에서 본 중력의 방향으로 바꾼다. 각도를 그대로 쓰면 폰을 세웠을 때 튄다
  const b = beta * rad, g = gamma * rad, turned = (window.screen.orientation?.angle ?? 0) * rad;
  const gx = Math.cos(b) * Math.sin(g), gy = Math.sin(b), gz = Math.cos(b) * Math.cos(g);
  const side = gx * Math.cos(turned) - gy * Math.sin(turned), up = gx * Math.sin(turned) + gy * Math.cos(turned);
  const now = { x: Math.asin(clamp(side)) / rad, y: Math.atan2(up, gz) / rad };
  rest ??= { ...now };
  rest.x += (now.x - rest.x) * 0.006;
  rest.y += (now.y - rest.y) * 0.006;
  Object.assign(tilt, { x: clamp((now.x - rest.x) / REACH), y: clamp((rest.y - now.y) / REACH), on: true });
};

/** 기울임을 받기 시작한다. 돌려주는 함수로 그만둔다. 마우스가 있는 기기에서는 아무 일도 하지 않는다 */
export function watchTilt() {
  if (!window.matchMedia("(pointer: coarse)").matches || !("DeviceOrientationEvent" in window)) return () => {};
  if (users++ === 0) window.addEventListener("deviceorientation", onTurn);
  return () => {
    if (--users > 0) return;
    window.removeEventListener("deviceorientation", onTurn);
    rest = null;
    Object.assign(tilt, { x: 0, y: 0, on: false });
  };
}

let asked = false;
/** 아이폰은 허락을 받아야 값이 온다. 손가락으로 누른 순간에만 물을 수 있어서, 3D 를 처음 누를 때 한 번 묻는다 */
export function askTilt() {
  const ask = window.DeviceOrientationEvent?.requestPermission;
  if (asked || tilt.on || typeof ask !== "function") return;
  asked = true;
  ask.call(window.DeviceOrientationEvent).catch(() => {});
}
