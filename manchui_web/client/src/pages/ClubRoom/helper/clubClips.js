/**
 * 동아리방의 사용법 영상: 팀원 초대 · 연습 잡는 순서 · 내 시간 칠하기 · 연습 시간 고르기. 끝과 처음의 모양이 같아서 이어서 되풀이된다.
 * 그리는 도구는 Formation/helper/clipKit.js 에 있다 (그림 칸 160 x 100).
 *
 * @typedef {"invite" | "plan" | "paint" | "pick"} ClubClipId
 * @typedef {import("../../Formation/helper/clipKit.js").Clip} Clip
 */
import { box, dot, finger, mix, n, NONE, part } from "../../Formation/helper/clipKit.js";

/** 나타났다가 끝나기 전에 사라지는 정도 @param {number} ms @param {number} from @param {number} end */
const shown = (ms, from, end) => part(ms, from, from + 260) * (1 - part(ms, end - 420, end - 120));

/* ───────── 표: 가로는 날짜, 세로는 시간 ───────── */

/** @param {{ x: number, y: number, w: number, h: number, gap: number }} grid @param {number} c @param {number} r */
const cellAt = ({ x, y, w, h, gap }, c, r) => ({ x: x + c * (w + gap), y: y + r * (h + gap), w, h });
/** 가운데에서 커지는 칸 @param {{ x: number, y: number, w: number, h: number }} cell @param {number} p */
const grow = ({ x, y, w, h }, p) => box(x + (w * (1 - p)) / 2, y + (h * (1 - p)) / 2, w * p, h * p, 3 * p);
/** @param {{ x: number, y: number, w: number, h: number, gap: number, cols: number, rows: number }} grid */
const cellsOf = (grid) =>
  Array.from({ length: grid.cols * grid.rows }, (_, i) => cellAt(grid, i % grid.cols, Math.floor(i / grid.cols)))
    .map((cell) => grow(cell, 1))
    .join("");
/** 아무것도 없으면 빈 그림 @param {string} d */
const some = (d) => d || NONE;

/* ───────── 팀원 초대하기: 공유 버튼 → 단톡방 → 받은 사람이 가입 ───────── */

const INVITE = { tap: 1150, sent: 1700, land: 2700, join: 4700, ms: 6600 };
const SHARE = { x: 57, y: 20 };
const LINK = { x: 120, y: 34, w: 40, h: 14 };
const JOIN = { x: 100, y: 68, w: 40, h: 14 };

/** @type {Clip} */
const invite = {
  title: "팀원 초대하기",
  ms: INVITE.ms,
  steps: [
    { at: 0, still: 1200, text: "팀 화면 위쪽의 공유 버튼 누르기" },
    { at: 1600, still: 3000, text: "단톡방에 링크 보내기" },
    { at: 3600, still: 5400, text: "받은 사람이 로그인하고 '팀 가입하기'" },
  ],
  words: [{ text: "팀 가입하기", x: JOIN.x + JOIN.w / 2, y: JOIN.y + JOIN.h / 2, w: 32 }],
  layers: [
    { d: box(14, 8, 52, 84, 7) + box(94, 8, 52, 84, 7), stroke: "edge", width: 1.2 },
    { d: box(20, 17, 24, 6, 3), fill: "soft" },
    { d: box(20, 46, 40, 15, 4) + box(20, 66, 40, 15, 4), fill: "faint" },
    { d: dot(25, 34, 4.4), fill: "one" },
    { d: dot(36, 34, 4.4), fill: "two" },
    { d: (ms) => dot(47, 34, 4.4 * shown(ms, INVITE.join + 250, INVITE.ms)), fill: "four" },
    { d: dot(SHARE.x, SHARE.y, 6.4), fill: "faint" },
    { d: `M${SHARE.x} ${SHARE.y + 1}L${SHARE.x} ${SHARE.y - 4}M${SHARE.x - 2} ${SHARE.y - 2}L${SHARE.x} ${SHARE.y - 4}L${SHARE.x + 2} ${SHARE.y - 2}M${SHARE.x - 3} ${SHARE.y}L${SHARE.x - 3} ${SHARE.y + 3.4}L${SHARE.x + 3} ${SHARE.y + 3.4}L${SHARE.x + 3} ${SHARE.y}`, stroke: "white", width: 1 },
    { d: box(JOIN.x, JOIN.y, JOIN.w, JOIN.h, 7), fill: "faint" },
    { d: (ms) => (ms < INVITE.join ? NONE : grow(JOIN, shown(ms, INVITE.join, INVITE.ms))), fill: "deep" },
    {
      // 링크: 버튼에서 나와 단톡방의 말풍선이 된다
      fill: "blue",
      d: (ms) => {
        const p = part(ms, INVITE.sent, INVITE.land);
        const size = shown(ms, INVITE.sent - 200, INVITE.ms);
        const w = mix(8, LINK.w, p) * size;
        const h = mix(8, LINK.h, p) * size;
        return box(mix(SHARE.x, LINK.x, p) - w / 2, mix(SHARE.y, LINK.y, p) - h / 2, w, h, 4);
      },
    },
    { d: (ms) => (shown(ms, INVITE.land - 60, INVITE.ms) > 0.95 ? `M${LINK.x - 12} ${LINK.y}L${LINK.x + 12} ${LINK.y}` : NONE), stroke: "white", width: 1.8 },
    ...finger([
      [150, 84, 96, 0],
      [950, SHARE.x, SHARE.y + 1, 0],
      [INVITE.tap, SHARE.x, SHARE.y + 1, 1],
      [1350, SHARE.x, SHARE.y + 1, 0],
      [2100, 80, 96, 0],
    ]),
    ...finger([
      [3600, 152, 98, 0],
      [4450, 122, 76, 0],
      [INVITE.join, 122, 76, 1],
      [4900, 122, 76, 0],
      [5600, 150, 98, 0],
    ]),
  ],
};

/* ───────── 연습 일정 잡기: 링크를 보내면 → 팀원이 칠하고 → 진한 칸을 연습으로 ───────── */

const PLAN = { x: 24, y: 30, w: 20, h: 12, gap: 3, cols: 5, rows: 4 };
const TIMES = { send: 500, paint: 2000, each: 750, tap: 5250, ms: 7200 };
/** 답하는 세 사람: 자리와 되는 칸 [날짜, 시간] */
const PEOPLE = [
  { x: 52, cells: [[0, 1], [0, 2], [2, 1], [2, 2]] },
  { x: 80, cells: [[2, 0], [2, 1], [2, 2], [3, 2], [3, 3]] },
  { x: 108, cells: [[1, 0], [1, 1], [2, 1], [2, 2], [4, 1]] },
];
const HEAD_Y = 14;
const BEST = cellAt(PLAN, 2, 1);

/** @type {Clip} */
const plan = {
  title: "연습 일정 잡기",
  ms: TIMES.ms,
  steps: [
    { at: 0, still: 1300, text: "일정 종합을 만들어 링크 보내기" },
    { at: 1900, still: 4400, text: "팀원이 되는 시간 칠하기" },
    { at: 4500, still: 6200, text: "연습 추가에서 진한 칸 고르기" },
  ],
  layers: [
    { d: cellsOf(PLAN), fill: "faint" },
    ...PEOPLE.map(({ cells }, i) => ({
      fill: /** @type {const} */ ("thin"),
      d: (/** @type {number} */ ms) => {
        const from = TIMES.paint + i * TIMES.each;
        if (ms < from) return NONE;
        return some(cells.map(([c, r], j) => grow(cellAt(PLAN, c, r), shown(ms, from + j * 90, TIMES.ms))).filter((d) => d !== NONE).join(""));
      },
    })),
    ...PEOPLE.map(({ x }, i) => ({ d: dot(x, HEAD_Y, 6), fill: /** @type {const} */ (["one", "two", "three"])[i] })),
    ...PEOPLE.map(({ x }, i) => ({
      // 링크 하나가 사람마다 간다
      fill: /** @type {const} */ ("blue"),
      d: (/** @type {number} */ ms) => {
        const from = TIMES.send + i * 130;
        const p = part(ms, from, from + 900);
        return dot(mix(80, x, p), mix(93, HEAD_Y, p), 3.2 * part(ms, from - 200, from) * (1 - part(ms, from + 900, from + 1150)));
      },
    })),
    {
      stroke: "white",
      width: 1.8,
      d: (ms) => {
        const p = shown(ms, TIMES.tap, TIMES.ms);
        return p < 0.05 ? NONE : box(BEST.x - 1.5, BEST.y - 1.5, BEST.w + 3, (BEST.h * 2 + PLAN.gap) * p + 3, 4);
      },
    },
    ...finger([
      [4400, 120, 98, 0],
      [5050, BEST.x + BEST.w / 2, BEST.y + 7, 0],
      [TIMES.tap, BEST.x + BEST.w / 2, BEST.y + 7, 1],
      [5450, BEST.x + BEST.w / 2, BEST.y + 7, 0],
      [6300, 126, 98, 0],
    ]),
  ],
};

/* ───────── 내 시간 칠하기: 꾹 누른 다음 끌기 ───────── */

const TABLE = { x: 18.5, y: 13, w: 18, h: 12, gap: 3, cols: 6, rows: 5 };
const PAINT = { down: 1150, hold: 1950, stop: 3500, up: 3750, ms: 6000 };
const FROM = cellAt(TABLE, 1, 1);
const TO = cellAt(TABLE, 3, 3);
const spot = (/** @type {{ x: number, y: number, w: number, h: number }} */ { x, y, w, h }) => [x + w / 2, y + h / 2 + 1];
/** 손가락이 지나온 칸: 시작한 칸에서 먼 순서로 칠해진다 */
const PAINTED = [0, 1, 2].flatMap((c) => [0, 1, 2].map((r) => ({ cell: cellAt(TABLE, c + 1, r + 1), far: Math.max(c, r) }))).sort((a, b) => a.far - b.far);

/** @type {Clip} */
const paint = {
  title: "내 시간 칠하기",
  ms: PAINT.ms,
  steps: [
    { at: 0, still: 1800, text: "칸을 꾹 누르기 (마우스는 바로)" },
    { at: PAINT.hold, still: 3300, text: "누른 채 끌어서 되는 시간 칠하기" },
    { at: PAINT.up, still: 4600, text: "손을 떼면 저장, 한 칸은 톡 누르기" },
  ],
  layers: [
    { d: cellsOf(TABLE), fill: "faint" },
    {
      fill: "four",
      d: (ms) => {
        const { hold, stop, ms: end } = PAINT;
        const step = (stop - hold) / 2.6;
        return some(PAINTED.map(({ cell, far }) => grow(cell, shown(ms, hold - 160 + far * step, end))).filter((d) => d !== NONE).join(""));
      },
    },
    {
      // 꾹 누르는 동안 커지는 원
      stroke: "white",
      width: 1.2,
      d: (ms) => {
        const p = part(ms, PAINT.down, PAINT.hold);
        return p <= 0 || p >= 1 ? NONE : dot(spot(FROM)[0], spot(FROM)[1], 7 + p * 6);
      },
    },
    ...finger([
      [150, 60, 98, 0],
      [950, ...spot(FROM), 0],
      [PAINT.down, ...spot(FROM), 1],
      [PAINT.hold, ...spot(FROM), 1],
      [PAINT.stop, ...spot(TO), 1],
      [PAINT.up, ...spot(TO), 0],
      [4500, 140, 98, 0],
    ]),
  ],
};

/* ───────── 연습 시간 고르기: 진한 칸을 하나씩 ───────── */

const HEAT = { x: 18.5, y: 8, w: 18, h: 13, gap: 3, cols: 6, rows: 4 };
/** 되는 사람 수 (날짜마다 시간 순서로) */
const COUNTS = [
  [0, 1, 1, 0],
  [1, 2, 1, 0],
  [2, 3, 3, 1],
  [0, 1, 2, 2],
  [1, 0, 1, 1],
  [0, 0, 2, 1],
];
const PICK = { first: 1500, second: 2400, make: 3900, ms: 5600 };
const ONE = cellAt(HEAT, 2, 1);
const TWO = cellAt(HEAT, 2, 2);
const MAKE = { x: 52, y: 78, w: 56, h: 15 };

/** @type {Clip} */
const pick = {
  title: "연습 시간 고르기",
  ms: PICK.ms,
  steps: [
    { at: 0, still: 1300, text: "진할수록 되는 사람이 많은 칸" },
    { at: 1400, still: 2900, text: "칸을 하나씩 누르기, 이어지면 한 연습" },
    { at: 3300, still: 4400, text: "'연습 만들기'까지 눌러야 끝" },
  ],
  words: [{ text: "연습 만들기", x: MAKE.x + MAKE.w / 2, y: MAKE.y + MAKE.h / 2, w: 40 }],
  layers: [
    { d: cellsOf(HEAT), fill: "faint" },
    ...[1, 2, 3].map((least) => ({
      fill: /** @type {const} */ ("thin"),
      d: COUNTS.flatMap((day, c) => day.map((count, r) => (count >= least ? grow(cellAt(HEAT, c, r), 1) : ""))).join(""),
    })),
    {
      stroke: "white",
      width: 1.8,
      d: (ms) => {
        const { first, second, ms: end } = PICK;
        const p = shown(ms, first, end);
        if (p < 0.05) return NONE;
        const more = part(ms, second, second + 220) * (HEAT.h + HEAT.gap);
        return box(ONE.x - 1.5, ONE.y - 1.5, ONE.w + 3, n((HEAT.h + more) * p + 3), 4);
      },
    },
    { d: box(MAKE.x, MAKE.y, MAKE.w, MAKE.h, 7.5), fill: "faint" },
    { d: (ms) => (ms < PICK.make ? NONE : grow(MAKE, shown(ms, PICK.make, PICK.ms))), fill: "deep" },
    ...finger([
      [150, 100, 98, 0],
      [1300, ...spot(ONE), 0],
      [PICK.first, ...spot(ONE), 1],
      [1700, ...spot(ONE), 0],
      [2200, ...spot(TWO), 0],
      [PICK.second, ...spot(TWO), 1],
      [2600, ...spot(TWO), 0],
      [3700, 80, MAKE.y + 9, 0],
      [PICK.make, 80, MAKE.y + 9, 1],
      [4100, 80, MAKE.y + 9, 0],
      [4800, 124, 99, 0],
    ]),
  ],
};

/** 설정의 "사용법 영상"에서도 이 순서대로 넘긴다. 본 것을 이 순서로 적어 두니 새 영상은 뒤에 더한다 @type {Record<ClubClipId, Clip>} */
export const CLUB_CLIPS = { invite, plan, paint, pick };
export const CLUB_CLIP_IDS = /** @type {ClubClipId[]} */ (Object.keys(CLUB_CLIPS));
