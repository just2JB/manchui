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

/** 느낌을 따로 적지 않은 버튼은 크기(px)를 보고 고른다 */
export function feelBySize(width, height) {
  if (height > 76) return "card";
  if (width > 220) return "wide";
  return width < height * 1.35 ? "icon" : "chip";
}

const DOWN_MS = 90;
/** 가로와 세로가 엇갈려 출렁여야 떡처럼 보인다 */
const BACK_X = { hz: 2.6, over: 0.42 };
const BACK_Y = { hz: 3.4, over: 0.42 };
const BACK_TIME = springTime(BACK_X);
/** 되튀며 이만큼 다시 눌리는 동안에는 흐려지지 않는다 */
const REBOUND = 0.25;

/** 손가락은 이만큼 기다렸다가 누른다: 목록을 밀려고 댄 것이면 그 사이에 취소가 온다 */
const TOUCH_WAIT_MS = 70;
/** 손가락이 이만큼(px) 움직이면 누르려던 것이 아니라 옆으로 넘기려던 것이다 */
const TOUCH_SLOP = 12;
/** 뗀 뒤 click 이 올 때까지 누르는 자리를 넓힌 채로 둔다 (index.css 의 [data-held]) */
const HELD_MS = 60;

export const isReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** transform 이 아니라 scale 을 움직인다: 요소가 이미 쓰는 transform(카드 기울기, 가운데 맞춤 …)과 겹쳐도 된다 */
const scale = (x, y) => `${x.toFixed(4)} ${y.toFixed(4)}`;

/** x · y 만큼 눌린 모양. 0: 그대로, 1: 다 눌림 */
function squashed(feel, x, y) {
  const shape = FEELS[feel];
  const look = { scale: scale(1 + (shape.x - 1) * x, 1 + (shape.y - 1) * y) };
  if (shape.dim) look.opacity = 1 - (1 - shape.dim) * Math.min(1, Math.max(0, (x - REBOUND) / (1 - REBOUND)));
  return look;
}

const backCache = new Map();
/** 떼었을 때: 다 눌린 모양에서 출렁이며 제 모양으로 */
function backFrames(feel) {
  if (!backCache.has(feel)) {
    const at = (t) => squashed(feel, 1 - springAt(t, BACK_X), 1 - springAt(t, BACK_Y));
    backCache.set(feel, springFrames(BACK_TIME, at, { scale: "none" }));
  }
  return backCache.get(feel);
}

/** 손대지 않아도 한 번 출렁인다 (바뀐 것 · 돌아와 앉은 것) */
export function bounceJelly(el, feel = "icon") {
  if (el?.animate && !isReducedMotion()) el.animate(backFrames(feel), BACK_TIME * 1000);
}

/** 누르는 자리를 넓힌 버튼 → 되돌릴 타이머 */
const widened = new WeakMap();
function widen(el) {
  clearTimeout(widened.get(el));
  if (el.dataset.held) return;
  // ::after 로 그림을 그리는 버튼은 ::before 를 넓힌다
  const drawn = getComputedStyle(el, "::after").content;
  el.dataset.held = !drawn || drawn === "none" || drawn === "normal" ? "after" : "before";
}
function narrow(el) {
  widened.set(el, setTimeout(() => delete el.dataset.held, HELD_MS));
}

let missed = null;
/** 넓힌 자리가 잘리는 버튼(overflow: hidden 인 카드)은 작아진 탓에 click 이 밖으로 빗나가기도 한다: 처음 크기 안이면 돌려준다 */
function returnClick(button) {
  const box = button.getBoundingClientRect();
  const onClick = (e) => {
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (!inside || button.contains(e.target)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    button.click();
  };
  missed?.abort();
  missed = new AbortController();
  window.addEventListener("click", onClick, { capture: true, once: true, signal: missed.signal });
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
  if (part === button) returnClick(button);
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
  const slide = (e) => {
    if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > TOUCH_SLOP) end(e);
  };
  const { signal } = over;
  if (event.pointerType === "touch") window.addEventListener("pointermove", slide, { signal });
  window.addEventListener("pointerup", end, { signal });
  window.addEventListener("pointercancel", end, { signal });
  button.addEventListener("pointerleave", end, { signal });
}

/** 뜰 때: 옆으로 먼저 퍼지고 세로로는 조금 늦게 늘어난다 (앱 usePop.ts 와 같다) */
const WIDE = { hz: 3, over: 0.14 };
const TALL = { hz: 2.4, over: 0.18 };
const POP_TIME = Math.max(springTime(WIDE), springTime(TALL));
const SEEN_TIME = 0.09;

/** 처음 크기 x · y 에서 튀어나온다. 자리는 요소의 transform-origin */
function pop(x, y) {
  const at = (t) => ({
    opacity: Math.min(1, t / SEEN_TIME),
    scale: scale(x + (1 - x) * springAt(t, WIDE), y + (1 - y) * springAt(t, TALL)),
  });
  return { seconds: POP_TIME, frames: springFrames(POP_TIME, at, { opacity: 1, scale: "none" }) };
}

/** 아래에서 올라온 시트는 지나친 만큼 위로 늘어났다가 돌아온다. 아래 끝은 떨어지지 않는다 */
const RISE = { hz: 1.9, over: 0.045 };
function rise() {
  const at = (t) => {
    const left = 1 - springAt(t, RISE);
    return { translate: `0 ${(Math.max(0, left) * 100).toFixed(2)}%`, scale: scale(1, 1 + Math.max(0, -left)) };
  };
  return { seconds: springTime(RISE), frames: springFrames(springTime(RISE), at, { translate: "none", scale: "none" }) };
}

const ENTRANCES = { menu: () => pop(0.5, 0.35), dialog: () => pop(0.92, 0.82), sheet: rise };
const made = {};
/** 방금 뜬 요소가 kind 에 맞게 떡처럼 나온다. 요소의 ref 로 바로 쓸 수 있다 */
const enter = (kind) => (el) => {
  if (!el?.animate || isReducedMotion()) return;
  made[kind] ??= ENTRANCES[kind]();
  el.animate(made[kind].frames, made[kind].seconds * 1000);
};
/** 메뉴: 눌린 버튼 쪽에서 (CSS 의 transform-origin) */
export const popJelly = enter("menu");
/** 가운데 뜨는 창 */
export const popDialog = enter("dialog");
/** 아래에서 올라오는 시트. transform-origin 을 아래쪽에 둔다 */
export const riseSheet = enter("sheet");
