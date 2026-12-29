import { useSyncExternalStore } from "react";
import { k } from "../../ClubRoom/Team/Formation/model/i18n";
import { HELPER, helperSetting } from "./helperSettings";
import { rules } from "./pack";
import { findSpot, leastOf, reveal, sightOf } from "./spots";

/**
 * 도우미의 상태와, 버튼 가리키기. 그리는 것은 HelperLive.jsx 가 한다.
 *
 * @typedef {import("./spots").Rect} Rect
 * @typedef {import("./pack").Topic} Topic
 * @typedef {"top" | "bottom" | null} Side
 * @typedef {{ spot: string, rect: Rect, side: Side, fx: number | null, tap: boolean, label: string, topic: Topic | null, last: boolean }} Aim
 *   감쌀 요소. side · fx: 눈이 있는 혹의 자리 · tap: 손이 눌러 보인다 · label: 여러 단계일 때 몇 번째인지
 *   topic: 물은 것을 안내하는 중이면 그 기능 · last: 그 기능의 버튼에 다 왔는지
 * @typedef {{ kind: "move", from: object, to: object, held: boolean } | { kind: "frame" }} Coach
 *   무대 위에서 손으로 보이는 것. move: 이 사람들을 점선 자리까지 (held: 지금 끌고 있다) · frame: 빈 곳을 꾹 눌러 끌어 모두 감싸기
 */

let state = {
  /** 지금 있는 서비스 (그 첫 화면의 주소) */
  owner: "",
  /** 제자리를 떠나 있다: 앉아 있던 도우미는 그리지 않는다 */
  out: false,
  /** 떠나온 자리 @type {Rect | null} */
  from: null,
  asking: false,
  /** @type {Aim | null} */
  aim: null,
  /** 돌아가기 전에 한 번 뛴다 */
  cheer: false,
  /** 물결칠 때마다 는다 */
  ripples: 0,
  /** 연습 중인 대형의 id */
  practice: null,
  /** 연습이 끝나고 자리를 알려 주는 동안 */
  hint: false,
  /** 자리에 앉아 먼저 거는 말. go: 누르면 할 일 @type {{ text: string, go: (() => void) | null } | null} */
  nudge: null,
  /** 사용법 영상 { id, all }. all: 다섯 가지를 넘겨 볼 수 있게 */
  clip: null,
  /** @type {Coach | null} */
  coach: null,
  /** 보인 대로 꾹 눌러 감싸는 중 */
  grip: false,
  /** 꾹 누르지 않고 끌어서 무대가 밀릴 때마다 는다 */
  slips: 0,
  /** 무대를 누르고 있는 동안 설명을 치운다 */
  hush: false,
  /** 폰 가로: 가리키는 버튼이 보이게 타임라인을 내려 두거나 올려 둔다 @type {import("./spots").Deck} */
  deck: null,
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

const EDITOR = /^\/formation\/(?:me|team\/[^/]+)\/([^/]+)\/?$/;
const TEAM_EDITOR = /^\/formation\/team\/[^/]+\/[^/]+\/?$/;
const HOME = /^\/formation\/?$/;
let path = "";
/** 지금 열린 대형의 id (편집기가 아니면 undefined) */
const openId = () => EDITOR.exec(path)?.[1];
/** 그 주소로. 없으면 그 서비스의 첫 화면으로 @type {(to?: string) => void} */
let goTo = () => {};

/** 대형을 여는 화면이 덮고 있는 동안. 편집기는 그 아래에서 먼저 그려진다. data-spot-wait: 화면을 받는 동안의 자리표시 */
const isCovered = () => document.querySelector(".fmOpening:not(.is-leaving), .fmSplash, [data-spot-wait]") != null;
/** data-spot-late: 화면은 열렸지만 아직 받고 있는 칸. 찾는 것이 여기에서 나올 수 있다 */
const isLate = () => document.querySelector("[data-spot-late]") != null;
const isHere = (name) => findSpot(name) != null;

/** 지금 열린 편집기 @type {{ canEdit: boolean, people: number, view3d: boolean, bends: "next" | "ghost" | null, calm: () => void, unpick: () => void, leave: (go: () => void) => void } | null} */
let editor = null;
/** people: 모두 몇 명인지 · view3d: 3D 로 보고 있다 · bends: 휠 동선을 보여 주는 버튼 · calm: 재생 · 마킹을 멈추고 평면으로 되돌린다 · unpick: 고른 사람을 푼다 · leave: 저장하고 나간다 */
export function noteEditor(open) {
  editor = open;
  return () => {
    if (editor === open) editor = null;
  };
}
const inEditor = ({ place }) => openId() != null && place === "editor";
/** 보기 전용에서도 그 칸까지는 열리지만, 고칠 수 있을 때만 쓰는 자리 */
const EDITS = ["bend", "load-audio", "beat-tempo"];
/** 그 버튼이 아예 없는 까닭. 안내할 수 있으면 null @param {Topic} topic */
export function whyNot(topic) {
  const { needs, path: steps } = topic;
  if (inEditor(topic) && editor) {
    if (!editor.canEdit && (steps.some((spot) => EDITS.includes(spot)) || !steps.some(isHere))) return k("보기 전용 대형에는 없는 버튼");
    if (editor.people < Math.max(...steps.map(leastOf))) return k("인원을 더 추가해야 쓸 수 있는 기능");
    if (steps.includes("bend") && !editor.bends) return k("앞뒤 대형과 자리가 다른 사람이 있어야 나오는 점");
  }
  // 목록이 보일 때와 대형을 열어 둔 때에만 알 수 있다
  const lacks = needs && (inEditor(topic) ? !TEAM_EDITOR.test(path) : HOME.test(path) && !isHere(needs.spot));
  return lacks ? needs.why : null;
}

/**
 * 휘는 점은 그 동선을 보여 주는 버튼 다음에 나온다. 휠 동선이 없는 대형에서는 버튼까지만 알려 준다.
 * 3D 에서는 사람을 고르기만 하면 3D 설정이 열린다
 */
function stepsOf(steps) {
  if (!editor) return steps;
  const { bends, view3d } = editor;
  if (view3d && steps.includes("pose3d")) return steps.filter((spot) => spot !== "dancer-set");
  if (!steps.includes("bend")) return steps;
  return bends ? steps.map((spot) => (spot === "next" ? bends : spot)) : steps.filter((spot) => spot !== "bend");
}
/** 화면에 있는 것 가운데 맨 뒤. 동선을 보여 주는 버튼은 재생 모드에도 있지만 휘는 점은 편집 모드에만 있다 */
const reachedIn = (steps) =>
  steps.findLastIndex((spot) => isHere(spot) && !((spot === "next" || spot === "ghost") && steps.includes("bend") && isHere("to-edit")));
/** 이것 다음에 거칠 것. 화면에 있을 때만 거치는 것은 세지 않는다 */
const pathAfter = (steps, at) => steps.slice(at + 1).filter((spot) => !rules.pass.has(spot));
/** 먼저 열어야 할 화면이 따로 있는지 @param {Topic} topic */
const isAway = ({ from }) => from != null && from !== path;
/** 지금 화면에서 이어지는 길. 다른 화면에서 시작하면 그 화면으로 데려간 뒤의 길 @param {Topic} topic */
export function pathFrom(topic) {
  const steps = stepsOf(topic.path);
  const at = isAway(topic) ? -1 : reachedIn(steps);
  return at >= 0 ? [steps[at], ...pathAfter(steps, at)] : pathAfter(steps, -1);
}

/* ───────── 가리키기 ───────── */

/**
 * steps: 감쌀 것. 화면에 있는 것 가운데 맨 뒤 · deck: 버튼과 상관없이 타임라인을 이렇게 둔다
 * guide: 물은 것을 안내하는 중이면 그 기능. 다른 곳을 누르면 그만두고, 마지막 것을 누르면 끝난다
 * away: 갈 화면이 아직 열리지 않았다. 지금 화면에도 같은 이름의 버튼이 있어 기다린다 · start: 그때 떠나온 화면. 돌아오면 그만둔다
 */
let want = null;
/** 안내에서 지나온 길: 처음에 몇 단계였는지 */
let total = 0;
let timer = 0;
let waitedSince = 0;
let aimedAt = 0;
/** 이때까지는 보지 않는다 (창이 열리거나 타임라인이 내려가는 동안) */
let restUntil = 0;
/** 지난번에 본 것. 두 번 이어서 같은 자리에 있어야 다 놓인 것이다 */
let seen = null;
/** 보이는 데까지 옮겨 본 자리 */
let shownSpot = null;
/** 사람을 고르는 무대: 이 안을 누르는 것은 안내를 따르는 것이다 @type {Rect | null} */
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
/** 타임라인이 다 내려갈 때까지 */
const DECK_MS = 260;
/** 메뉴와 뒤로 가기로는, 그다음 것이 이만큼 안 나올 때 되돌아간다. 화면이 열리는 동안에도 보인다 */
const MENU_MS = 2500;
/** 여러 번 누르는 자리에서는 손을 뗀 지 이만큼 지나야 넘어간다 */
const STAY_MS = 1400;

const near = (a, b) => Math.abs(a - b) < 1.5;
const isSame = (a, b) => near(a.x, b.x) && near(a.y, b.y) && near(a.w, b.w) && near(a.h, b.h);
/** 폰 가로: 타임라인이 무대 아래쪽에 떠 있다 */
const floats = () => window.matchMedia("(orientation: landscape) and (max-height: 500px)").matches;
/** 여러 명을 고르면 생기는 버튼. 여러 명 고르기는 누르기만 해서는 끝나지 않는다 */
const PICKED = "bar-spacing";
const pickedMany = () => isHere(PICKED);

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

/** moving: 스크롤을 따라가는 중이라 멈출 때까지 기다리지 않는다 */
function look(moving = false) {
  const asked = want;
  const now = Date.now();
  if (!asked || now < restUntil) return;
  // 물어보는 창은 화면을 받는 동안에도 열린다
  const covered = !asked.quick && (asked.away || isCovered());
  const steps = stepsOf(asked.steps);
  const at = covered ? -1 : stepAt(steps, now);
  const found = at >= 0 ? findSpot(steps[at]) : null;
  const rect = found?.rect();
  if (!rect || rect.w <= 0) {
    seen = null;
    // 여는 데 걸리는 시간은 세지 않는다
    if (covered || isLate()) waitedSince = now;
    // 감싸고 있던 버튼이 사라졌다
    if (state.aim) set({ aim: null });
    if (asked.guide && now - waitedSince > LOST_MS) release(false);
    return;
  }
  if (asked.guide && asked.steps.at(-1) === "crowd" && pickedMany()) {
    release(true);
    return;
  }
  const spot = steps[at];
  const deck = floats() ? (asked.deck ?? found.deck) : null;
  if (deck !== state.deck) {
    restUntil = now + DECK_MS;
    seen = null;
    set({ deck });
    return;
  }
  const settled = seen?.spot === spot && isSame(seen.rect, rect);
  seen = { spot, rect };
  if (!settled && !moving && !asked.quick) return;
  const sight = spot === "ask" ? "all" : sightOf(found.el, rect);
  if (sight !== "all" && shownSpot !== spot && !moving) {
    shownSpot = spot;
    reveal(found.el, rect);
    return;
  }
  // 손으로 스크롤해서 화면 밖으로 나갔다
  if (sight === "none") {
    if (state.aim) set({ aim: null });
    if (asked.guide && now - waitedSince > LOST_MS) release(false);
    return;
  }
  point(asked, steps, at, rect, found);
}

function point(asked, steps, at, rect, found) {
  const spot = steps[at];
  waitedSince = Date.now();
  if (at < gone && rules.menu.has(spot)) turned = true;
  const held = rules.stay.has(steps[gone]);
  gone = at;
  room = found.room?.() ?? (rules.stay.has(spot) ? rect : null);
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
  set({ out: true, cheer: false, hush: state.hush && !fresh, aim: { spot, rect, side, fx, tap, label, topic: guide, last: left === 1 } });
}

function begin(next, wait) {
  want = next;
  total = 0;
  gone = -1;
  turned = false;
  seen = null;
  shownSpot = null;
  waitedSince = Date.now();
  restUntil = Date.now() + wait;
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
  set({ aim: null, cheer, asking: false, hush: false });
  // 연습은 끄는 동안에도 내려 둔다. 안내는 누른 것이 다 눌린 뒤에 되돌린다
  if (state.deck && !state.practice) setTimeout(() => !want && set({ deck: null }), DECK_MS * 2);
}

/** 제자리로 다 돌아왔다 */
export const settle = () => set({ out: false, from: null, cheer: false });
/** 돌아갈 자리 @returns {Rect | null} */
export const seatRect = () => findSpot("seat")?.rect() ?? null;

/** 연습에서: 이것을 감싼다. 여럿이면 화면에 있는 것 가운데 맨 뒤 @param {string[]} steps @param {{ side?: Side, tap?: boolean, deck?: import("./spots").Deck }} [how] */
export const aimAt = (steps, how) => begin({ side: null, fx: null, tap: false, ...how, steps, guide: null }, 0);
export const aimOff = (cheer = false) => {
  if (want || state.aim) release(cheer);
};

/** 무대 위에서 손으로 보인다. null 이면 치운다 @param {Coach | null} coach */
export const showCoach = (coach) => {
  if (coach !== state.coach) set({ coach });
};
export const setGrip = (grip) => {
  if (grip !== state.grip) set({ grip });
};
export const slip = () => set({ slips: state.slips + 1 });

/* ───────── 물어보기 ───────── */

/** @param {Rect} from 앉아 있던 자리 */
export function ask(from) {
  if (state.out || state.practice) return;
  set({ asking: true, out: true, from, hint: false, nudge: null });
  begin({ steps: ["ask"], side: "top", fx: 0.09, tap: false, quick: true, guide: null }, 0);
}
export const closeAsk = () => release(false);
/** 감싼 것이 움직였다 (키보드 · 결과 · 스크롤) */
export const reaim = () => look(true);
export const ripple = () => set({ ripples: state.ripples + 1 });

/** 그 기능까지 안내한다 @param {Topic} topic */
export function lead(topic) {
  const away = isAway(topic);
  const here = !away && topic.path.some(isHere);
  const far = !here && !inEditor(topic);
  set({ asking: false, clip: null, nudge: null });
  // 두 번 누른 것의 둘째 누름에 그만두지 않게
  aimedAt = Date.now();
  if (openId() != null && !far) {
    /** 평면에서만 나오는 것 */
    const flat = topic.path.findLast((spot) => spot === "zoom" || spot === "bend");
    // 재생 · 마킹 중이거나 3D 로 보고 있으면 없는 버튼도 있다
    if (!here || (flat && !isHere(flat))) editor?.calm();
    // 폰에서는 고른 사람 칸이 타임라인과 그 위의 버튼을 덮는다
    else if (!topic.path.some(leastOf)) editor?.unpick();
  }
  begin({ steps: topic.path, side: null, fx: null, tap: false, guide: topic, away, start: away ? path : null }, 0);
  if (!far) return;
  const go = () => goTo(away ? topic.from : undefined);
  if (editor) editor.leave(go);
  else go();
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
const lastSpot = () => (rules.page && want?.guide ? stepsOf(want.steps).at(-1) : undefined);
/** 고리가 옮겨 가기 전에 마지막 버튼부터 눌렀다: 이름을 적자마자 만들기를 누른다 @param {Element | null} el */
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
  } else if (aim.last && (aim.spot !== "crowd" || pickedMany())) release(true);
  else {
    waitedSince = now;
    if (room) hush();
    else ripple();
  }
}
/** 무대에서 고르는 동안 설명이 사람을 가리지 않게. 고르지 못했으면 다시 나온다 */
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
export const isBusy = () => state.practice != null || state.asking || want != null || state.clip != null;
/** @param {string} id 꾸러미의 영상 @param {boolean} [all] */
export function showClip(id, all = false) {
  if (want || state.asking) release(false);
  set({ clip: { id, all }, nudge: null });
}
export const closeClip = () => set({ clip: null });

/* ───────── 연습 ───────── */

export const startPractice = (id) => {
  aimOff();
  set({ practice: id, hint: false });
};
const HINT_MS = 3200;
/** hint: 도우미가 제자리로 가서, 물어볼 때는 여기라고 알려 준다 @param {boolean} hint */
export function endPractice(hint) {
  const from = seatRect();
  stop();
  const shown = hint && helperSetting(HELPER.on) === 1;
  const seat = shown ? from : null;
  set({ practice: null, coach: null, aim: null, cheer: false, hint: shown, out: seat != null, from: seat, deck: null });
  if (shown) setTimeout(() => set({ hint: false }), HINT_MS);
}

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

/** 도우미가 자리로 옮겨 앉는다 (첫 화면의 카드에서) @param {Rect} from */
export const sitFrom = (from) => set({ out: true, from });

/** 화면이 바뀔 때마다 @param {string} pathname @param {(to?: string) => void} go 그 주소로 (없으면 첫 화면으로) */
export function setPlace(pathname, go) {
  goTo = go;
  if (pathname === path) return;
  path = pathname;
  if (state.nudge) set({ nudge: null });
  // 연습하던 대형에서 나왔다
  if (state.practice && openId() !== state.practice) endPractice(false);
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
  set({ out: false, from: null, asking: false, aim: null, cheer: false, practice: null, hint: false, nudge: null, clip: null, coach: null, grip: false, hush: false, deck: null });
}
/** 서비스로 들어왔다. 다른 서비스에서 바로 넘어오면 그쪽이 치우기 전에 먼저 그려지므로 여기에서도 치운다 @param {string} at 그 서비스의 첫 화면 */
export function enterPlace(at) {
  if (state.owner === at) return;
  leavePlace();
  set({ owner: at });
}
