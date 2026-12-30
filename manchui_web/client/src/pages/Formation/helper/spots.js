import { rules } from "./pack";

/**
 * 도우미가 가리킬 수 있는 자리. 버튼에 data-spot="이름" 을 적어 두면 여기서 찾는다 (이름은 꾸러미의 spots).
 * 도우미만 쓰는 이름: seat 앉는 자리 · ask 물어보는 창의 입력칸.
 *
 * @typedef {{ x: number, y: number, w: number, h: number }} Rect 화면 좌표 (px)
 * @typedef {{ el: Element, rect: () => Rect }} Found
 */

const toRect = ({ left, top, width, height }) => ({ x: left, y: top, w: width, h: height });
export const rectOf = (el) => toRect(el.getBoundingClientRect());

function isShown(el) {
  const { width, height } = el.getBoundingClientRect();
  if (width <= 0 || height <= 0 || el.closest("[inert]")) return false;
  return el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
}

/** 긴 화면을 덮은 창. 그 아래의 버튼은 보여도 누를 수 없다 */
const topSheet = () => [...document.querySelectorAll('[aria-modal="true"]')].findLast((el) => isShown(el) && !el.closest(".fmHelper"));

/** 지금 화면에서 그 자리를 찾는다 @param {string} name @returns {Found | null} */
export function findSpot(name) {
  const sheet = rules.page && name !== "seat" && name !== "ask" ? topSheet() : null;
  const all = [...(sheet ?? document).querySelectorAll(`[data-spot~="${name}"]`)];
  // 같은 이름이 여럿일 때 앞의 것을 가리키는 것이 있다. 나머지는 뒤의 것(나중에 뜬 창)이다
  const el = rules.first.has(name) ? all.find(isShown) : all.findLast(isShown);
  return el ? { el, rect: () => rectOf(el) } : null;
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
/** 화면에서 아래쪽에 뜬 줄을 뺀 칸 */
function screenFor(el) {
  let bottom = window.innerHeight;
  const bars = document.querySelectorAll(BAR);
  if (bars.length && !isFloating(el)) {
    for (const one of bars) if (!one.contains(el) && isShown(one)) bottom = Math.min(bottom, coverOf(one, el));
  }
  return { x: 0, y: 0, w: window.innerWidth, h: bottom };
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
}
