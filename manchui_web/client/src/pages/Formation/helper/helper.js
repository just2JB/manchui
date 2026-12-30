import { useSyncExternalStore } from "react";
import { rules } from "./pack";
import { findSpot, reveal, sightOf } from "./spots";

/**
 * 도우미의 상태와, 버튼 가리키기. 그리는 것은 HelperLive.jsx 가 한다.
 *
 * @typedef {import("./spots").Rect} Rect
 * @typedef {import("./pack").Topic} Topic
 * @typedef {"top" | "bottom" | null} Side
 * @typedef {{ no: number, spot: string, rect: Rect, side: Side, fx: number | null, tap: boolean, label: string, topic: Topic | null, last: boolean }} Aim
 *   감쌀 요소. no: 다른 곳으로 옮길 때마다 새 번호 (스크롤을 따라 붙어 갈 때는 그대로) · side · fx: 캐릭터가 앉을 자리 · tap: 손이 눌러 보인다 · label: 여러 단계일 때 몇 번째인지
 *   topic: 물은 것을 안내하는 중이면 그 기능 · last: 그 기능의 버튼에 다 왔는지
 */

let state = {
  /** 지금 있는 서비스 (그 첫 화면의 주소) */
  owner: "",
  /** 제자리를 떠나 있다: 앉아 있던 도우미는 그리지 않는다 */
  out: false,
  /** 떠나온 자리 @type {Rect | null} */
  from: null,
  /** 제자리로 돌아가는 중. 아니면 가리킬 것을 찾는 동안 있던 자리에서 기다린다 */
  back: false,
  asking: false,
  /** @type {Aim | null} */
  aim: null,
  /** 돌아가기 전에 한 번 뛴다 */
  cheer: false,
  /** 가리키던 것을 누를 때마다 는다: 캐릭터가 출렁인다 */
  ripples: 0,
  /** 자리에 앉아 먼저 거는 말. go: 누르면 할 일 @type {{ text: string, go: (() => void) | null } | null} */
  nudge: null,
  /** 사용법 영상 { id, all }. all: 다섯 가지를 넘겨 볼 수 있게 */
  clip: null,
  /** 여러 번 누르는 자리를 누르고 있는 동안 설명을 치운다 */
  hush: false,
};
const listeners = new Set();
const subscribe = (tell) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((tell) => tell());
}
/** @template T @param {(now: typeof state) => T} pick @returns {T} */
export function useHelper(pick) {
  const read = () => pick(state);
  return useSyncExternalStore(subscribe, read, read);
}

/* ───────── 지금 화면 ───────── */

let path = "";
/** 그 주소로. 없으면 그 서비스의 첫 화면으로 @type {(to?: string) => void} */
let goTo = () => {};

/** data-spot-wait: 화면을 받는 동안의 자리표시 */
const isCovered = () => document.querySelector("[data-spot-wait]") != null;
/** data-spot-late: 화면은 열렸지만 아직 받고 있는 칸. 찾는 것이 여기에서 나올 수 있다 */
const isLate = () => document.querySelector("[data-spot-late]") != null;
const isHere = (name) => findSpot(name) != null;

/** 화면에 있는 것 가운데 맨 뒤 */
const reachedIn = (steps) => steps.findLastIndex(isHere);
/** 이것 다음에 거칠 것. 화면에 있을 때만 거치는 것은 세지 않는다 */
const pathAfter = (steps, at) => steps.slice(at + 1).filter((spot) => !rules.pass.has(spot));
/** 먼저 열어야 할 화면이 따로 있는지 @param {Topic} topic */
const isAway = ({ from }) => from != null && from !== path;
/* ───────── 가리키기 ───────── */

/**
 * steps: 감쌀 것. 화면에 있는 것 가운데 맨 뒤
 * guide: 물은 것을 안내하는 중이면 그 기능. 다른 곳을 누르면 그만두고, 마지막 것을 누르면 끝난다
 * away: 갈 화면이 아직 열리지 않았다. 지금 화면에도 같은 이름의 버튼이 있어 기다린다 · start: 그때 떠나온 화면. 돌아오면 그만둔다
 */
let want = null;
/** 안내에서 지나온 길: 처음에 몇 단계였는지 */
let total = 0;
let timer = 0;
let waitedSince = 0;
let aimedAt = 0;
/** 지난번에 본 것. 두 번 이어서 같은 자리에 있어야 다 놓인 것이다 */
let seen = null;
/** 보이는 데까지 옮겨 본 자리 */
let shownSpot = null;
/** 여러 번 누르는 자리: 이 안을 누르는 것은 안내를 따르는 것이다 @type {Rect | null} */
let room = null;
/** 안내에서 지금 가 있는 자리 */
let gone = -1;
/** 메뉴나 뒤로 가기로 되돌아온 적이 있는지. 마지막 버튼이 없는 화면이면 끝없이 돌게 된다 */
let turned = false;
/** 마지막으로 화면에 손을 대거나 뗀 때 */
let touchedAt = 0;

const LOOK_MS = 110;
/** 다음 버튼이 이만큼 안 나오면 그만둔다 */
const LOST_MS = 4000;
/** 메뉴와 뒤로 가기로는, 그다음 것이 이만큼 안 나올 때 되돌아간다. 화면이 열리는 동안에도 보인다 */
const MENU_MS = 2500;
/** 여러 번 누르는 자리에서는 손을 뗀 지 이만큼 지나야 넘어간다 */
const STAY_MS = 1400;

const near = (a, b) => Math.abs(a - b) < 1.5;
const isSame = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.w, b.w) && near(a.h, b.h);
/** 화면에 있는 것 가운데 지금 가리킬 것 */
function stepAt(steps, now) {
  const at = reachedIn(steps);
  if (at < 0) return at;
  if (gone > at && rules.menu.has(steps[at]) && (turned || isLate() || now - waitedSince < MENU_MS)) return -1;
  // 날짜나 칸을 고르는 동안에는 저장 버튼이 켜져도 머문다. 다 고르고 내려가서 버튼이 보이면 넘어간다
  const on = state.aim ? steps.indexOf(state.aim.spot) : -1;
  if (on < 0 || at <= on || !rules.stay.has(steps[on]) || !isHere(steps[on])) return at;
  const next = findSpot(steps[at]);
  return now - touchedAt < STAY_MS || sightOf(next.el, next.rect()) !== "all" ? on : at;
}

/** moving: 스크롤을 따라가는 중이다. 앉아 있는 버튼에는 멈출 때까지 기다리지 않고 붙어 간다 */
function look(moving = false) {
  const asked = want;
  const now = Date.now();
  if (!asked) return;
  const covered = asked.away || isCovered();
  const { steps } = asked;
  const at = covered ? -1 : stepAt(steps, now);
  const found = at >= 0 ? findSpot(steps[at]) : null;
  const rect = found?.rect();
  if (!rect || rect.w <= 0) {
    seen = null;
    // 여는 데 걸리는 시간은 세지 않는다
    if (covered || isLate()) waitedSince = now;
    // 감싸고 있던 버튼이 사라졌다. 안내하는 중이면 그 자리에서 다음 것을 기다린다
    if (state.aim) set({ aim: null, back: !asked.guide });
    if (asked.guide && now - waitedSince > LOST_MS) release(false);
    return;
  }
  const spot = steps[at];
  const settled = seen?.spot === spot && isSame(seen.rect, rect);
  seen = { spot, rect };
  const follows = moving && state.aim?.spot === spot;
  if (!settled && !follows) return;
  const sight = sightOf(found.el, rect);
  if (sight !== "all" && shownSpot !== spot && !follows) {
    shownSpot = spot;
    reveal(found.el, rect);
    return;
  }
  // 손으로 스크롤해서 화면 밖으로 나갔다
  if (sight === "none") {
    if (state.aim) set({ aim: null, back: true });
    if (asked.guide && now - waitedSince > LOST_MS) release(false);
    return;
  }
  point(asked, steps, at, rect, found, follows);
}

let count = 0;
function point(asked, steps, at, rect, found, follows) {
  const spot = steps[at];
  waitedSince = Date.now();
  if (at < gone && rules.menu.has(spot)) turned = true;
  const held = rules.stay.has(steps[gone]);
  gone = at;
  room = rules.stay.has(spot) ? rect : null;
  const old = state.aim;
  if (old?.spot === spot && isSame(old.rect, rect)) return;
  const fresh = old?.spot !== spot;
  const { side, fx, tap, guide } = asked;
  const left = 1 + pathAfter(steps, at).length;
  total = Math.max(total, left);
  if (fresh) {
    aimedAt = Date.now();
    // 키보드로 고른 안내면 그 버튼에서 이어서 누를 수 있게. 이름을 적거나 칸을 고르던 중이면 초점을 뺏지 않는다
    const busy = rules.page && (held || document.activeElement?.matches("input, textarea, select"));
    if (guide && keyed && !busy) found.el.focus?.({ preventScroll: true });
  }
  const label = guide && total > 1 ? `${total - left + 1} / ${total}` : "";
  const no = follows ? old.no : (count += 1);
  set({ out: true, back: false, cheer: false, hush: state.hush && !fresh, aim: { no, spot, rect, side, fx, tap, label, topic: guide, last: left === 1 } });
}

function begin(next) {
  want = next;
  total = 0;
  gone = -1;
  turned = false;
  seen = null;
  shownSpot = null;
  waitedSince = Date.now();
  clearInterval(timer);
  timer = setInterval(look, LOOK_MS);
}
function stop() {
  want = null;
  room = null;
  clearInterval(timer);
}

function release(cheer) {
  stop();
  set({ aim: null, back: true, cheer, asking: false, hush: false });
}

/** 제자리로 다 돌아왔다 */
export const settle = () => set({ out: false, from: null, back: false, cheer: false });
/** 돌아갈 자리 @returns {Rect | null} */
export const seatRect = () => findSpot("seat")?.rect() ?? null;

/* ───────── 물어보기 ───────── */

/** @param {Rect} from 앉아 있던 자리 */
export function ask(from) {
  if (state.out) return;
  // 버튼을 기다리던 안내가 남아 있으면 물어보는 중에 끼어든다
  stop();
  set({ asking: true, out: true, back: false, aim: null, from, nudge: null });
}
/** 떠날 자리: 물어보는 창에 앉아 있으면 거기 */
const leaveFrom = () => (state.asking && findSpot("ask")?.rect()) || state.from;
export function closeAsk() {
  set({ from: leaveFrom() });
  release(false);
}

/** 그 기능까지 안내한다 @param {Topic} topic */
export function lead(topic) {
  const away = isAway(topic);
  const here = !away && topic.path.some(isHere);
  set({ from: leaveFrom(), asking: false, back: false, clip: null, nudge: null });
  // 두 번 누른 것의 둘째 누름에 그만두지 않게
  aimedAt = Date.now();
  begin({ steps: topic.path, side: null, fx: null, tap: false, guide: topic, away, start: away ? path : null });
  if (!here) goTo(away ? topic.from : undefined);
}

const SLOP = 10;
let pressedAt = 0;
/** 마지막으로 쓴 것이 키보드인지 */
let keyed = false;
/** 그 뒤로 화면을 누른 적이 있는지 @param {number} when */
export const pressedSince = (when) => pressedAt > when;
export const isKeyed = () => keyed;
/** 같은 이름의 다른 것을 눌러도 (팀 카드가 여럿일 때) 안내를 따르는 것이다. 긴 화면에서만 본다 @param {Element | null} el */
const isSpot = (el, spot) => rules.page && el?.closest(`[data-spot~="${spot}"]`) != null;
/** 가리키는 버튼과 같은 양식의 다른 칸: 날짜를 고르다가 시간을 바꿀 수 있다. 뒤로 가기는 양식 안에 있어도 나가는 것이다 @param {Element | null} el */
const isBeside = (el, spot) =>
  ![...rules.menu].some((name) => isSpot(el, name)) && el?.closest("[data-spot-form]")?.contains(findSpot(spot)?.el ?? null) === true;
/** 안내의 마지막 자리 */
const lastSpot = () => (rules.page && want?.guide ? want.steps.at(-1) : undefined);
/** 도우미가 옮겨 가기 전에 마지막 버튼부터 눌렀다: 이름을 적자마자 만들기를 누른다 @param {Element | null} el */
const isDone = (el) => lastSpot() != null && isSpot(el, lastSpot()) && !el?.closest(":disabled");
/** 화면을 누를 때마다. 누름은 그대로 아래로 간다 @param {number} x @param {number} y @param {Element | null} [el] 누른 것 */
function noteTouch(x, y, el = null) {
  const { aim } = state;
  const now = Date.now();
  pressedAt = now;
  if (isDone(el)) {
    release(true);
    return;
  }
  if (!want?.guide || !aim) return;
  const rect = room ?? aim.rect;
  const inside = x > rect.x - SLOP && x < rect.x + rect.w + SLOP && y > rect.y - SLOP && y < rect.y + rect.h + SLOP;
  if (!inside && !isSpot(el, aim.spot)) {
    if (rules.page && isBeside(el, aim.spot)) {
      waitedSince = now;
      hush();
      // 안내가 시작되자마자 잘못 누른 것은 봐준다
    } else if (now - aimedAt > 400) release(false);
  } else if (aim.last) release(true);
  else {
    waitedSince = now;
    if (room) hush();
    else set({ ripples: state.ripples + 1 });
  }
}
/** 칸을 고르는 동안 설명이 가리지 않게. 고르지 못했으면 다시 나온다 */
const HUSH_MS = 2200;
let hushed = 0;
function hush() {
  set({ hush: true });
  clearTimeout(hushed);
  hushed = setTimeout(() => set({ hush: false }), HUSH_MS);
}

/** 화면의 누름 · 키 · 스크롤을 엿듣는다. 그 서비스에 있는 동안 (HelperHost.jsx) */
export function listen() {
  const over = new AbortController();
  const options = { capture: true, passive: true, signal: over.signal };
  /** 긴 화면에서 누르기 시작한 것. 끌어서 화면을 넘기는 것과 누르는 것은 손을 뗄 때 갈린다 */
  let down = null;
  window.addEventListener("pointerdown", (e) => {
    keyed = false;
    touchedAt = Date.now();
    if (rules.page) {
      pressedAt = touchedAt;
      down = { x: e.clientX, y: e.clientY, el: e.target };
    } else noteTouch(e.clientX, e.clientY);
  }, options);
  window.addEventListener("pointerup", (e) => {
    touchedAt = Date.now();
    if (!down) return;
    const { x, y, el } = down;
    down = null;
    // 끌어서 칠하는 자리가 아니면 화면을 넘긴 것이다
    const paints = state.aim && rules.stay.has(state.aim.spot) && isSpot(el, state.aim.spot);
    if (paints || Math.hypot(e.clientX - x, e.clientY - y) < SLOP) noteTouch(x, y, el);
  }, options);
  window.addEventListener("pointercancel", () => {
    down = null;
  }, options);
  // 이름을 적는 동안에도 머문다
  window.addEventListener("input", () => {
    touchedAt = Date.now();
  }, options);
  // 이름을 적고 엔터로 보냈다
  window.addEventListener("submit", (e) => {
    const spot = lastSpot();
    const last = spot && findSpot(spot)?.el;
    if (last && e.target.contains(last)) release(true);
  }, options);
  window.addEventListener("keydown", (e) => {
    keyed = true;
    touchedAt = Date.now();
    const { aim } = state;
    if (e.key === "Escape" && want?.guide) release(false);
    if (e.key !== "Enter" && e.key !== " ") return;
    // 버튼을 키보드로 눌렀다
    const on = document.activeElement;
    if (isDone(on)) release(true);
    else if (aim && (findSpot(aim.spot)?.el.contains(on) || isSpot(on, aim.spot))) {
      noteTouch(aim.rect.x + aim.rect.w / 2, aim.rect.y + aim.rect.h / 2);
    }
  }, options);
  let frame = 0;
  const follow = () => {
    if (!want || !state.aim) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => look(true));
  };
  window.addEventListener("scroll", follow, options);
  window.addEventListener("resize", follow, options);
  return () => {
    over.abort();
    cancelAnimationFrame(frame);
  };
}

/* ───────── 사용법 영상 ───────── */

/** 다른 것을 알려 주고 있으면 저절로 뜨는 것은 참는다 */
export const isBusy = () => state.asking || want != null || state.clip != null;
/** @param {string} id 꾸러미의 영상 @param {boolean} [all] */
export function showClip(id, all = false) {
  if (want || state.asking) release(false);
  set({ clip: { id, all }, nudge: null });
}
export const closeClip = () => set({ clip: null });

/* ───────── 먼저 거는 말 ───────── */

const NUDGE_MS = 7000;
let nudged = 0;
/** 앉은 자리에서 먼저 말을 건다. 다른 것을 알려 주고 있거나 자리가 없으면 false @param {string} text @param {() => void} [go] 누르면 할 일 */
export function nudge(text, go) {
  const seat = seatRect();
  // 화면을 내려서 자리가 안 보이면 다음에 말한다
  if (state.out || isBusy() || !seat || seat.y < 0) return false;
  set({ nudge: { text, go: go ?? null } });
  clearTimeout(nudged);
  nudged = setTimeout(hideNudge, NUDGE_MS);
  return true;
}
/** 키보드로 그 말에 가 있으면 떠날 때까지 둔다 */
function hideNudge() {
  if (document.activeElement?.matches(".fmSeat__hint--go")) nudged = setTimeout(hideNudge, NUDGE_MS);
  else set({ nudge: null });
}

/** 화면이 바뀔 때마다 @param {string} pathname @param {(to?: string) => void} go 그 주소로 (없으면 첫 화면으로) */
export function setPlace(pathname, go) {
  goTo = go;
  if (pathname === path) return;
  path = pathname;
  if (state.nudge) set({ nudge: null });
  if (state.clip) closeClip();
  if (state.asking) release(false);
  // 다른 팀의 화면으로 데려갔는데 되돌아왔다. 여기에도 같은 이름의 버튼이 있어 엉뚱한 팀의 것을 가리키게 된다
  else if (want && !want.away && want.start === pathname) release(false);
  else if (want) {
    seen = null;
    want = { ...want, away: false };
  }
}
/** 그 서비스에서 나갔다 */
export function leavePlace() {
  stop();
  clearTimeout(nudged);
  path = "";
  set({ out: false, from: null, back: false, asking: false, aim: null, cheer: false, nudge: null, clip: null, hush: false });
}
/** 서비스로 들어왔다. 다른 서비스에서 바로 넘어오면 그쪽이 치우기 전에 먼저 그려지므로 여기에서도 치운다 @param {string} at 그 서비스의 첫 화면 */
export function enterPlace(at) {
  if (state.owner === at) return;
  leavePlace();
  set({ owner: at });
}
