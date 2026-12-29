/**
 * 사용법 영상을 그리는 도구. 영상 하나는 겹(ClipLayer)마다 그때의 모양을 정한 것이고, 그리는 쪽(ClipView)이 프레임마다 부른다.
 * 그림 칸은 가로 160, 세로 100 이다. 영상은 helperClips.js(대형 서비스)와 ClubRoom/helper/clubClips.js(동아리방)에 있다.
 *
 * @typedef {import("../../ClubRoom/Team/Formation/model/i18n.js").Words} Words
 * @typedef {"floor" | "edge" | "faint" | "soft" | "white" | "one" | "two" | "three" | "four" | "thin" | "deep" | "blue" | "ink"} ClipTone
 * @typedef {{ d: string | ((ms: number) => string), fill?: ClipTone, stroke?: ClipTone, width?: number, dash?: string }} ClipLayer
 * @typedef {{ at: number, still: number, text: Words }} ClipStep at: 시작하는 때 · still: 멈춰 두고 보일 때 (ms)
 * @typedef {{ text: Words, x: number, y: number, w: number }} ClipWord x · y: 가운데
 * @typedef {{ title: Words, ms: number, steps: ClipStep[], layers: ClipLayer[], words?: ClipWord[] }} Clip
 */
import { handShape } from "./handArt.js";

export const CLIP_W = 160;
export const CLIP_H = 100;
export const NONE = "M0 0";

/** @param {number} a @param {number} b @param {number} p */
export function mix(a, b, p) {
  return a + (b - a) * p;
}
/** from ~ to 사이에서 0 → 1 로 부드럽게 @param {number} ms @param {number} from @param {number} to */
export function part(ms, from, to) {
  const p = Math.min(1, Math.max(0, (ms - from) / (to - from)));
  return p * p * (3 - 2 * p);
}
/** @param {number} v */
export function n(v) {
  return Math.round(v * 100) / 100;
}
/** @param {number} x @param {number} y @param {number} r */
export function dot(x, y, r) {
  if (r < 0.05) return NONE;
  return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
}
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} r */
export function box(x, y, w, h, r) {
  if (w < 0.05 || h < 0.05) return NONE;
  const c = Math.min(r, w / 2, h / 2);
  const side = w - 2 * c;
  const tall = h - 2 * c;
  return `M${n(x + c)} ${n(y)}h${n(side)}a${n(c)} ${n(c)} 0 0 1 ${n(c)} ${n(c)}v${n(tall)}a${n(c)} ${n(c)} 0 0 1 ${n(-c)} ${n(c)}h${n(-side)}a${n(c)} ${n(c)} 0 0 1 ${n(-c)} ${n(-c)}v${n(-tall)}a${n(c)} ${n(c)} 0 0 1 ${n(c)} ${n(-c)}Z`;
}

/* ───────── 손 ───────── */

/** 연습에서 무대 위에 그리는 손(handArt.js)과 같은 모양 */
const { x: HAND_X, y: HAND_Y, rest: HAND } = handShape(0.52);
/**
 * 손가락이 지나는 곳 [때, x, y, 누르고 있으면 1]. 처음 것보다 앞이거나 마지막 것보다 뒤면 화면에 없다
 * @param {number} ms @param {number[][]} way @returns {number[] | null} [x, y, 눌린 정도]
 */
function fingerAt(ms, way) {
  const last = way.length - 1;
  if (ms <= way[0][0] || ms >= way[last][0]) return null;
  let i = 0;
  while (i < last - 1 && ms >= way[i + 1][0]) i += 1;
  const a = way[i];
  const b = way[i + 1];
  const p = part(ms, a[0], b[0]);
  // 누르고 떼는 것은 움직이는 것보다 빠르다
  const down = mix(a[3], b[3], part(ms, b[0] - 140, b[0]));
  return [mix(a[1], b[1], p), mix(a[2], b[2], p), down];
}
/** 누르면 손끝이 닿고 둥근 표시가 나온다. 누르지 않은 손은 조금 떨어져 있다 @param {number[][]} way @returns {ClipLayer[]} */
export const finger = (way) => [
  {
    stroke: "white",
    width: 0.9,
    d: (ms) => {
      const at = fingerAt(ms, way);
      return at && at[2] > 0.02 ? dot(at[0], at[1], 4 + at[2] * 3.5) : NONE;
    },
  },
  {
    fill: "white",
    stroke: "ink",
    width: 0.8,
    d: (ms) => {
      const at = fingerAt(ms, way);
      if (!at) return NONE;
      const away = 1 - at[2];
      return `M${n(at[0] + HAND_X + away * 1.6)} ${n(at[1] + HAND_Y + away * 3)}${HAND}`;
    },
  },
];

/** 지금 몇 번째 단계인지 @param {Pick<Clip, "steps">} clip @param {number} ms */
export function clipStep({ steps }, ms) {
  let at = 0;
  for (let i = 1; i < steps.length; i += 1) if (ms >= steps[i].at) at = i;
  return at;
}
