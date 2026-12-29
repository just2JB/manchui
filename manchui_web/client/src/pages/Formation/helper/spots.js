import { rules } from "./pack";

/**
 * 도우미가 가리킬 수 있는 자리. 버튼에 data-spot="이름" 을 적어 두면 여기서 찾는다 (이름은 꾸러미의 spots).
 * 도우미만 쓰는 이름: seat 앉는 자리 · ask 물어보는 창의 입력칸 · coach-from, coach-to 무대 위에 그린 자리.
 * 무대 위의 사람들은 따로 적지 않고 지금 그려진 것을 본다.
 *
 * @typedef {{ x: number, y: number, w: number, h: number }} Rect 화면 좌표 (px)
 * @typedef {"down" | "up" | null} Deck 폰 가로에서 떠 있는 타임라인: 내려야 · 올려야 보이는 자리인지
 * @typedef {{ el: Element, rect: () => Rect | null, room?: () => Rect, deck: Deck }} Found room: 이 안을 누르는 것은 안내를 따르는 것이다
 */

/** 사람을 고르라고 할 때: 몇 명이 있어야 하는지 */
const PEOPLE = { someone: 1, pair: 2, crowd: 2, trio: 3 };
export const leastOf = (name) => PEOPLE[name] ?? 0;

const toRect = ({ left, top, width, height }) => ({ x: left, y: top, w: width, h: height });
export const rectOf = (el) => toRect(el.getBoundingClientRect());

function isShown(el) {
  const { width, height } = el.getBoundingClientRect();
  if (width <= 0 || height <= 0 || el.closest("[inert]")) return false;
  return el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
}

/** 폰 가로에서는 타임라인이 무대 아래쪽과 그 밑의 버튼 줄을 덮고 떠 있다 */
function deckOf(el) {
  if (el.closest(".fmTlDock")) return "up";
  return el.closest(".fmStageWrap, .fmDeck") ? "down" : null;
}

/* ───────── 무대 위의 사람들 ───────── */

/** 누르는 자리(점의 1.6배)에서 보이는 점의 반지름을 구한다 (stage/DancerLayer.jsx) */
const HIT = 1.6;
/** 점 하나를 감쌀 때 · 여럿을 한꺼번에 감쌀 때 점보다 얼마나 크게 */
const SNUG = 1.04;
const LOOSE = 1.45;
function dotOf(dancer, scale) {
  const { x, y, w, h } = rectOf(dancer.querySelector(".fmDancer__hit"));
  const r = (w / 2 / HIT) * scale;
  return { x: x + w / 2 - r, y: y + h / 2 - r, w: r * 2, h: r * 2 };
}
/** 입체 무대의 가장자리에서 고리가 잘리지 않게. 위에는 캐릭터가 선다 */
const EDGE = 14;
const TOP = 52;

/** 고칠 수 있는 무대의 사람들을 한꺼번에 */
function findPeople(least) {
  const solid = document.querySelector(".fm3d[data-people]");
  if (solid) {
    if (Number(solid.dataset.people) < least) return null;
    const room = () => rectOf(solid);
    const rect = () => {
      const { x, y, w, h } = room();
      return { x: x + EDGE, y: y + TOP, w: w - EDGE * 2, h: h - TOP - EDGE };
    };
    return { el: solid, rect, room, deck: "down" };
  }
  const stage = document.querySelector(".fmStage:not(.fmStage--marking)");
  const dancers = [...(stage?.querySelectorAll(".fmDancer--draggable") ?? [])];
  if (dancers.length < least) return null;
  const room = () => rectOf(stage);
  const rect = () => {
    const box = room();
    const dots = dancers.map((dancer) => dotOf(dancer, LOOSE));
    const x0 = Math.max(box.x, Math.min(...dots.map(({ x }) => x)));
    const y0 = Math.max(box.y, Math.min(...dots.map(({ y }) => y)));
    const x1 = Math.min(box.x + box.w, Math.max(...dots.map(({ x, w }) => x + w)));
    const y1 = Math.min(box.y + box.h, Math.max(...dots.map(({ y, h }) => y + h)));
    // 확대해서 아무도 보이지 않으면 무대를 가리킨다
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : box;
  };
  return { el: stage, rect, room, deck: "down" };
}
/** 동선을 휘는 점은 작아서 넉넉히 감싼다 (px) */
const BEND_R = 14;
function findBend() {
  const dot = document.querySelector('.fmStage [data-spot="bend"]');
  if (!dot) return null;
  const rect = () => {
    const { x, y, w, h } = rectOf(dot);
    const r = Math.max(BEND_R, w * 0.7);
    return { x: x + w / 2 - r, y: y + h / 2 - r, w: r * 2, h: r * 2 };
  };
  return { el: dot, rect, deck: "down" };
}
/** 연습에서 끌 사람 */
function findDancer(selector) {
  const dancer = document.querySelector(`.fmStage ${selector}`);
  return dancer ? { el: dancer, rect: () => dotOf(dancer, SNUG), deck: "down" } : null;
}

/** 긴 화면을 덮은 창. 그 아래의 버튼은 보여도 누를 수 없다 */
const topSheet = () => [...document.querySelectorAll('[aria-modal="true"]')].findLast((el) => isShown(el) && !el.closest(".fmHelper"));

/** 지금 화면에서 그 자리를 찾는다 @param {string} name @returns {Found | null} */
export function findSpot(name) {
  if (name in PEOPLE) return findPeople(PEOPLE[name]);
  if (name === "bend") return findBend();
  if (name === "dancer-0") return findDancer(".fmDancer");
  if (name === "dancer-on") return findDancer(".fmDancer--selected");
  const sheet = rules.page && name !== "seat" && name !== "ask" ? topSheet() : null;
  const all = [...(sheet ?? document).querySelectorAll(`[data-spot~="${name}"]`)];
  // 같은 이름이 여럿일 때 앞의 것을 가리키는 것이 있다. 나머지는 뒤의 것(나중에 뜬 창)이다
  const el = rules.first.has(name) ? all.find(isShown) : all.findLast(isShown);
  return el ? { el, rect: () => rectOf(el), deck: deckOf(el) } : null;
}

/* ───────── 화면 밖에 있을 때 ───────── */

const SCROLLS = /auto|scroll/;
const CLIPS = /auto|scroll|hidden|clip/;
/** 이만큼은 삐져나와도 보이는 것으로 친다 */
const SLACK = 8;

/** 이것을 품은 칸들. 떠 있는 것(position: fixed)은 그 바깥의 칸에 잘리지 않는다 */
function parentsOf(el) {
  const list = [];
  for (let at = el; at && at !== document.body; at = at.parentElement) {
    if (at !== el) list.push(at);
    if (getComputedStyle(at).position === "fixed") break;
  }
  return list;
}
/** 화면 아래쪽에 떠서 내용을 덮는 줄에 적는다 */
const BAR = "[data-spot-bar]";
/** 화면에 떠 있는 것. 스크롤과 상관없이 그 자리에 있다. data-spot-page: 화면을 채우고 안에서 스크롤되는 바탕이라 떠 있는 것이 아니다 */
function isFloating(el) {
  const root = [el, ...parentsOf(el)].at(-1);
  return getComputedStyle(root).position === "fixed" && !root.matches("[data-spot-page]");
}
/** 이 줄이 덮기 시작하는 높이. 제자리에 놓인 줄(sticky)은 그 아래의 것을 덮지 않는다 */
function coverOf(bar, el) {
  const { position } = getComputedStyle(bar);
  const { top, bottom } = bar.getBoundingClientRect();
  const over = position === "fixed" || (position === "sticky" && top > window.innerHeight / 2 && bottom > el.getBoundingClientRect().top);
  return over ? top : Infinity;
}
/** 화면에서 위쪽 줄과 아래쪽에 뜬 줄을 뺀 칸 */
function screenFor(el) {
  const bar = document.querySelector(".fmAppBar");
  const top = bar && !bar.contains(el) && document.querySelector(".fmApp")?.contains(el) ? bar.getBoundingClientRect().bottom : 0;
  let bottom = window.innerHeight;
  const bars = document.querySelectorAll(BAR);
  if (bars.length && !isFloating(el)) {
    for (const one of bars) if (!one.contains(el) && isShown(one)) bottom = Math.min(bottom, coverOf(one, el));
  }
  return { x: 0, y: top, w: window.innerWidth, h: bottom - top };
}

/** 이것이 보이는 칸: 화면과, 이것을 품은 스크롤 칸이 겹친 곳 */
function frameOf(el) {
  const base = screenFor(el);
  let [x0, y0, x1, y1] = [base.x, base.y, base.x + base.w, base.y + base.h];
  for (const box of parentsOf(el)) {
    const { overflowX, overflowY } = getComputedStyle(box);
    const { x, y, w, h } = rectOf(box);
    if (CLIPS.test(overflowX)) [x0, x1] = [Math.max(x0, x), Math.min(x1, x + w)];
    if (CLIPS.test(overflowY)) [y0, y1] = [Math.max(y0, y), Math.min(y1, y + h)];
  }
  return { x0, y0, x1, y1 };
}

/** 다 보이는지("all"), 걸쳐 있는지("part"), 안 보이는지("none") @param {Element} el @param {Rect} rect */
export function sightOf(el, { x, y, w, h }) {
  const { x0, y0, x1, y1 } = frameOf(el);
  if (x > x0 - SLACK && y > y0 - SLACK && x + w < x1 + SLACK && y + Math.min(h, 80) < y1 + SLACK) return "all";
  return x + w > x0 && x < x1 && y + h > y0 && y < y1 ? "part" : "none";
}

/** 이것을 품은 스크롤을 옮겨 가운데로 @param {Element} el @param {Rect} rect */
export function reveal(el, { x, y, w, h }) {
  const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const off = (at, size, from, room) => (at < from || at + size > from + room ? at + size / 2 - (from + room / 2) : 0);
  const screen = screenFor(el);
  const floor = screen.y + screen.h;
  for (const box of parentsOf(el)) {
    const { overflowX, overflowY } = getComputedStyle(box);
    const view = rectOf(box);
    // 스크롤되는 칸이 아래쪽 줄의 뒤까지 이어진다
    if (rules.page && floor > view.y) view.h = Math.min(view.h, floor - view.y);
    const left = SCROLLS.test(overflowX) && box.scrollWidth > box.clientWidth + 1 ? off(x, w, view.x, view.w) : 0;
    const top = SCROLLS.test(overflowY) && box.scrollHeight > box.clientHeight + 1 ? off(y, Math.min(h, view.h), view.y, view.h) : 0;
    if (left || top) box.scrollBy({ left, top, behavior });
  }
  const top = off(y, Math.min(h, screen.h), screen.y, screen.h);
  if (top && document.querySelector(".fmApp")?.contains(el)) window.scrollBy({ top, behavior });
}
