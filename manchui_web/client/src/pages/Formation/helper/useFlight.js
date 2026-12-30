import { useEffect, useRef, useState } from "react";
import { isReducedMotion } from "../../../utils/jelly";
import { RIDER } from "./ringArt";

/** @typedef {{ x: number, y: number }} Point */

/** 기뻐서 한 번 뛰기: 움츠렸다가 올라갔다 내려온다 */
const HOP_MS = 420;
const HOP = [
  { offset: 0, transform: "none", easing: "ease-out" },
  { offset: 0.26, transform: "scale(1.32, 0.68)", easing: "ease-out" },
  { offset: 0.62, transform: "translateY(-20px) scale(0.88, 1.12)", easing: "ease-in" },
  { offset: 1, transform: "none" },
];
/** 앉을 때와 눌렀을 때: 납작해졌다가 출렁이며 돌아온다 */
const SQUASH_MS = 460;
const SQUASH = [
  { offset: 0, transform: "none", easing: "ease-out" },
  { offset: 0.16, transform: "scale(1.36, 0.64)", easing: "ease-in-out" },
  { offset: 0.42, transform: "scale(0.9, 1.1)", easing: "ease-in-out" },
  { offset: 0.68, transform: "scale(1.05, 0.95)", easing: "ease-in-out" },
  { offset: 1, transform: "none" },
];

/** 천천히 떠나 부드럽게 앉는다 @param {number} p */
const easeBoth = (p) => (p < 0.4 ? 3.125 * p * p : 1 - (1 - p) ** 3 * (0.5 / 0.216));
/** 날아가던 중에 트는 것이라 바로 빠르게 @param {number} p */
const easeOut = (p) => 1 - (1 - p) ** 3;
const FRAMES = 18;
const at = (/** @type {Point} */ { x, y }) => `translate(${x - RIDER / 2}px, ${y - RIDER / 2}px)`;

/** 가는 길: 살짝 떠올랐다가 앉고, 가는 쪽으로 늘어난다 @param {Point} a @param {Point} b @param {(p: number) => number} ease */
function framesOf(a, b, ease) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const far = Math.hypot(dx, dy);
  const turn = Math.atan2(dy, dx);
  return Array.from({ length: FRAMES + 1 }, (_, i) => {
    const p = ease(i / FRAMES);
    const mid = Math.sin(Math.PI * p);
    const pull = Math.min(0.4, far / 600) * mid;
    const here = at({ x: a.x + dx * p, y: a.y + dy * p - Math.min(24, far * 0.08) * mid });
    return { transform: `${here} rotate(${turn}rad) scale(${1 + pull}, ${1 - pull * 0.5}) rotate(${-turn}rad)` };
  });
}

/** @param {import("react").RefObject<HTMLElement>} ref */
function createFlight(ref) {
  /** 지금 있는 곳. 날아가는 중이면 앉을 곳 @type {Point | null} */
  let spot = null;
  /** @type {Animation | null} */
  let run = null;
  const stop = () => {
    run?.cancel();
    run = null;
  };
  /** 날아가는 중에 지금 보이는 곳 */
  const seen = () => {
    const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(ref.current).transform);
    return { x: m41 + RIDER / 2, y: m42 + RIDER / 2 };
  };
  const put = (/** @type {Point} */ to) => {
    spot = to;
    ref.current.style.transform = at(to);
    ref.current.style.opacity = "1";
  };
  const wobble = (/** @type {Keyframe[]} */ frames, /** @type {number} */ duration) => void ref.current?.firstElementChild.animate(frames, { duration });
  return {
    /** 바로 거기에 놓는다 @param {Point} to */
    place: (to) => {
      stop();
      put(to);
    },
    /** 화면에 없으면 거기에 놓는다 @param {Point} to */
    wait: (to) => {
      if (!spot) put(to);
    },
    /** 지금 있는 곳(없으면 from)에서 날아가 앉으면 then @param {Point | null} from @param {Point} to @param {() => void} then @param {boolean} [jump] */
    go: (from, to, then, jump = false) => {
      const turning = run != null;
      const start = turning ? seen() : (spot ?? from);
      stop();
      put(to);
      if (!start || isReducedMotion()) {
        then();
        return;
      }
      const frames = framesOf(start, to, turning ? easeOut : easeBoth);
      const duration = Math.min(480, 200 + Math.hypot(to.x - start.x, to.y - start.y) * 0.45);
      if (jump) wobble(HOP, HOP_MS);
      const now = ref.current.animate(frames, { duration, delay: jump ? HOP_MS : 0, fill: "backwards" });
      run = now;
      now.onfinish = () => {
        if (run !== now) return;
        run = null;
        then();
      };
    },
    hide: () => {
      stop();
      spot = null;
      if (ref.current) ref.current.style.opacity = "0";
    },
    squash: () => {
      if (!isReducedMotion()) wobble(SQUASH, SQUASH_MS);
    },
  };
}

/** 캐릭터의 몸이 화면 위를 옮겨 다니는 것. 옮기기만 하고 다시 그리지 않아서, 화면이 바뀌느라 바빠도 끊기지 않는다 */
export function useFlight() {
  const bodyRef = useRef(null);
  const [flight] = useState(() => createFlight(bodyRef));
  useEffect(() => flight.hide, [flight]);
  return { bodyRef, flight };
}
