import { DANCER_RADIUS, cubicPoint, curveControls } from "../model/formationModel";

/** 동선 양 끝을 이만큼 잘라 점 안으로 파고들지 않게 한다 (m) */
export const PATH_TRIM = DANCER_RADIUS + 0.06;
/** 두 점이 거의 붙어 있어 그릴 길도, 휘는 점도 없다 */
export const isShortPath = (from, to) => Math.hypot(to.x - from.x, to.y - from.y) <= PATH_TRIM * 2;
/** 두 대형 사이에 휠 수 있는 길이 하나라도 있나 (대형이 없으면 없다) */
export const hasPath = (from, to) => Object.entries(to ?? {}).some(([id, at]) => from?.[id] && at && !isShortPath(from[id], at));

/** 이보다 덜 움직였으면 끈 것이 아니라 누른 것으로 본다 (px) */
export const DRAG_THRESHOLD_PX = 4;
/** 이만큼 누르고 있으면: 사람은 메뉴, 빈 곳은 영역 고르기, 동선 위 원은 점 1개 ↔ 2개 */
export const LONG_PRESS_MS = 500;

/* ───────── 화면 px ↔ 무대 m ───────── */

export function toStagePoint(svg, clientX, clientY) {
  const matrix = svg?.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y };
}

/** 화면 1px 이 무대 몇 m 인지 */
export function unitsPerPixel(svg) {
  const matrix = svg?.getScreenCTM();
  return matrix && matrix.a ? 1 / matrix.a : 0.01;
}

export function rectFrom(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

/* ───────── 동선 ───────── */

/** 3차 베지어의 blossom f(u, v, w) */
function blossom(pts, u, v, w) {
  const step = (ps, t) =>
    ps.slice(1).map((p, i) => ({
      x: ps[i].x + (p.x - ps[i].x) * t,
      y: ps[i].y + (p.y - ps[i].y) * t,
    }));
  return step(step(step(pts, u), v), w)[0];
}

/**
 * 화면에 그릴 동선 (3차 베지어, 화면 좌표). 양 끝은 점 안으로 파고들지 않게 잘라 낸다. 너무 짧으면 null.
 * start: 앞부분(0~start)은 그리지 않는다 (이동 중에 이미 지나간 동선)
 * @returns {{ d: string, back: string, tail: {x1,y1,x2,y2} } | null}
 *   back: 도착 쪽부터 그린 같은 선. 출발 쪽이 움직여도 점선 무늬가 흐르지 않는다 · tail: 화살촉을 붙일 끝
 */
export function curveGeometry(from, to, [c1, c2], start = 0) {
  const pts = [from, c1, c2, to];
  let len = 0;
  let prev = from;
  for (let i = 1; i <= 12; i += 1) {
    const p = cubicPoint(from, c1, c2, to, i / 12);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  if (len <= PATH_TRIM * 2) return null;
  const t1 = 1 - PATH_TRIM / len;
  const t0 = PATH_TRIM / len + start;
  if (t0 >= t1) return null;
  // [t0, t1] 만 떼어 낸 곡선의 조절점
  const p0 = blossom(pts, t0, t0, t0);
  const q1 = blossom(pts, t0, t0, t1);
  const q2 = blossom(pts, t0, t1, t1);
  const p1 = blossom(pts, t1, t1, t1);
  return {
    d: `M${p0.x} ${p0.y} C${q1.x} ${q1.y} ${q2.x} ${q2.y} ${p1.x} ${p1.y}`,
    back: `M${p1.x} ${p1.y} C${q2.x} ${q2.y} ${q1.x} ${q1.y} ${p0.x} ${p0.y}`,
    tail: { x1: q2.x, y1: q2.y, x2: p1.x, y2: p1.y },
  };
}

/** 저장 좌표의 동선 → 화면 좌표의 조절점 */
export const viewControls = (toView, a, b, bend) => curveControls(a, b, bend).map(toView);

/** 선 끝(x2,y2)에 붙이는 작은 화살촉 */
export function arrowHead({ x1, y1, x2, y2 }, size = 0.16) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const bx = x2 - ux * size;
  const by = y2 - uy * size;
  const half = size * 0.55;
  return `${x2},${y2} ${bx - uy * half},${by + ux * half} ${bx + uy * half},${by - ux * half}`;
}

/** 고른 사람들 가운데와, 모두를 감싸는 반지름 (저장 좌표) */
export function ringAround(ids, positions) {
  const pts = ids.map((id) => positions[id]).filter(Boolean);
  if (pts.length === 0) return null;
  const c = { x: pts.reduce((a, q) => a + q.x, 0) / pts.length, y: pts.reduce((a, q) => a + q.y, 0) / pts.length };
  const radius = Math.max(0.9, ...pts.map((q) => Math.hypot(q.x - c.x, q.y - c.y) + DANCER_RADIUS + 0.35));
  return { c, radius };
}
