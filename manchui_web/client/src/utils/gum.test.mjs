import assert from "node:assert/strict";
import { test } from "node:test";
import { gumLook, stretch } from "./gum.js";

const HOME = { start: 0, end: 70 };
const TEAM = { start: 200, end: 290 };
const SHAPE = { thick: 36, corner: 18 };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1, `${what}: ${a} ≠ ${b}`);

test("제자리에서 출발해 새 자리에 선다", () => {
  for (const [from, to] of [[HOME, TEAM], [TEAM, HOME]]) {
    const motion = stretch(from, to, 15);
    const [first, last] = [motion.at(0), motion.at(motion.seconds)];
    near(first.start, from.start, "처음 앞");
    near(first.end, from.end, "처음 뒤");
    near(first.rest, from.end - from.start, "처음 길이");
    near(last.start, to.start, "끝 앞");
    near(last.end, to.end, "끝 뒤");
    near(last.rest, to.end - to.start, "끝 길이");
  }
});

test("가는 쪽 끝이 먼저 나가 길게 늘어난다", () => {
  const go = stretch(HOME, TEAM, 15).at(0.12);
  assert.ok(go.end > 200 && go.start < 40, JSON.stringify(go));
  const back = stretch(TEAM, HOME, 15).at(0.12);
  assert.ok(back.start < 100 && back.end > 250, JSON.stringify(back));
});

test("멀리 가도 멈출 때는 정한 만큼만 찌그러진다", () => {
  for (const far of [60, 120, 300]) {
    const to = { start: far, end: far + 70 };
    const motion = stretch(HOME, to, 15);
    let short = Infinity;
    for (let t = 0; t < motion.seconds; t += 0.005) short = Math.min(short, motion.at(t).end - motion.at(t).start);
    assert.ok(short > 70 - 24 && short < 70 - 8, `${far}px: ${short}`);
  }
});

test("벽이 있으면 벽에서 멈춘다", () => {
  const motion = stretch(HOME, TEAM, 15, { start: 0, end: 292 });
  let [far, near_] = [0, Infinity];
  for (let t = 0; t < motion.seconds; t += 0.005) {
    far = Math.max(far, motion.at(t).end);
    near_ = Math.min(near_, motion.at(t).start);
  }
  assert.equal(far, 292);
  assert.equal(near_, 0);
});

test("멈춘 모양은 곧은 알약이다", () => {
  const look = gumLook(TEAM, SHAPE);
  assert.equal(look.whole, "translateX(245px) scale(1, 1)");
  assert.equal(look.head, "translateX(-27px)");
  assert.equal(look.tail, "translateX(27px)");
  assert.match(look.top, /, 0\)$/, "허리가 파이지 않는다");
});

test("늘어나면 얇아지고 허리가 파인다", () => {
  const look = gumLook({ start: 0, end: 250, rest: 70 }, SHAPE);
  const [, fat] = look.whole.match(/scale\(1, ([\d.]+)\)/);
  const [, waist] = look.top.match(/, ([\d.]+)\)$/);
  assert.ok(fat < 0.8 && fat >= 0.72, fat);
  assert.ok(waist > 0.5 && waist <= 0.62, waist);
});
