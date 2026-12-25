import { springAt, springFrames, springTime } from "./spring.js";

/** 누른 동안의 모양: 가로 · 세로 배율과 흐린 정도. 작은 것일수록 많이 눌린다 (앱 useSquish.ts 와 같다) */
const FEELS = {
  icon: { x: 1.14, y: 0.74, dim: 0.6 },
  tab: { x: 1.14, y: 0.74 },
  chip: { x: 1.07, y: 0.8 },
  wide: { x: 1.025, y: 0.86 },
  row: { x: 1.02, y: 0.82 },
  card: { x: 0.97, y: 0.95 },
};
const DOWN_MS = 90;
/** 가로와 세로가 엇갈려 출렁여야 떡처럼 보인다 */
const BACK_X = { hz: 2.6, over: 0.42 };
const BACK_Y = { hz: 3.4, over: 0.42 };
const BACK_TIME = springTime(BACK_X);
/** 되튀며 이만큼 다시 눌리는 동안에는 흐려지지 않는다 */
const REBOUND = 0.25;

/** 손가락은 이만큼 기다렸다가 누른다: 목록을 밀려고 댄 것이면 그 사이에 취소가 온다 */
const TOUCH_WAIT_MS = 70;
/** 뗀 뒤 click 이 올 때까지 누르는 자리를 넓힌 채로 둔다 (index.css 의 [data-held]) */
const HELD_MS = 60;

/** 메뉴가 뜰 때: 옆으로 먼저 퍼지고 세로로는 조금 늦게 늘어난다 (앱 usePop.ts 와 같다) */
const WIDE = { hz: 3, over: 0.14 };
const TALL = { hz: 2.4, over: 0.18 };
const POP_TIME = Math.max(springTime(WIDE), springTime(TALL));
const SEEN_TIME = 0.09;

export const isReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const scale = (x, y) => `scale(${x.toFixed(4)}, ${y.toFixed(4)})`;

/** x · y 만큼 눌린 모양. 0: 그대로, 1: 다 눌림 */
function squashed(feel, x, y) {
  const shape = FEELS[feel];
  const look = { transform: scale(1 + (shape.x - 1) * x, 1 + (shape.y - 1) * y) };
  if (shape.dim) look.opacity = 1 - (1 - shape.dim) * Math.min(1, Math.max(0, (x - REBOUND) / (1 - REBOUND)));
  return look;
}

const backCache = new Map();
/** 떼었을 때: 다 눌린 모양에서 출렁이며 제 모양으로 */
export function backFrames(feel) {
  if (!backCache.has(feel)) {
    const at = (t) => squashed(feel, 1 - springAt(t, BACK_X), 1 - springAt(t, BACK_Y));
    backCache.set(feel, springFrames(BACK_TIME, at, { transform: "none" }));
  }
  return backCache.get(feel);
}

/** 누르는 자리를 넓힌 버튼 → 되돌릴 타이머 */
const widened = new WeakMap();
function widen(el) {
  clearTimeout(widened.get(el));
  el.dataset.held = "";
}
function narrow(el) {
  widened.set(el, setTimeout(() => delete el.dataset.held, HELD_MS));
}

/** el 을 납작하게 누른다. 돌려준 함수를 부르면 되튄다 (다 눌리기 전에 불러도 다 눌린 다음에). button: 손이 누르고 있는 버튼 */
function squeeze(el, feel, button) {
  const still = isReducedMotion();
  const down = el.animate([still ? { opacity: FEELS.icon.dim } : squashed(feel, 1, 1)], {
    duration: DOWN_MS,
    easing: "ease-out",
    fill: "forwards",
  });
  const shrinks = !still && el === button;
  if (shrinks) widen(button);
  const back = () => {
    down.cancel();
    if (still) return;
    el.animate(backFrames(feel), BACK_TIME * 1000);
    if (shrinks) narrow(button);
  };
  return () => {
    if (down.playState === "finished") back();
    else down.onfinish = back;
  };
}

/** button 의 pointerdown 을 받아, 떼거나 취소할 때까지 떡처럼 누른다. part: 버튼 안의 한 부분만 눌리게 할 때 */
export function holdJelly(event, button, feel, part = button) {
  if (event.button !== 0 || !part?.animate || button.matches(":disabled")) return;
  let release = null;
  const press = () => {
    release ??= squeeze(part, feel, button);
  };
  const waiting = event.pointerType === "touch" ? setTimeout(press, TOUCH_WAIT_MS) : press();

  const over = new AbortController();
  const end = (e) => {
    if (e.pointerId !== event.pointerId) return;
    over.abort();
    clearTimeout(waiting);
    // 짧게 톡 친 것도 눌린 모습을 보인다. 목록을 민 것이면 아무 일도 없던 것으로
    if (e.type === "pointerup") press();
    release?.();
  };
  const { signal } = over;
  window.addEventListener("pointerup", end, { signal });
  window.addEventListener("pointercancel", end, { signal });
  button.addEventListener("pointerleave", end, { signal });
}

const popAt = (t) => ({
  opacity: Math.min(1, t / SEEN_TIME),
  transform: scale(0.5 + 0.5 * springAt(t, WIDE), 0.35 + 0.65 * springAt(t, TALL)),
});
let popFrames = null;

/** 방금 뜬 메뉴를 transform-origin 자리에서 떡처럼 튀어나오게 한다 */
export function popJelly(el) {
  if (!el?.animate || isReducedMotion()) return;
  popFrames ??= springFrames(POP_TIME, popAt, { opacity: 1, transform: "none" });
  el.animate(popFrames, POP_TIME * 1000);
}
