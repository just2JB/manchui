import assert from "node:assert/strict";
import { test } from "node:test";
import { springAt, springFrames, springTime, springTrack } from "./spring.js";

const JELLY = { hz: 2.5, over: 0.4 };

test("멈춘 자리에서 출발해 1 에 선다", () => {
  assert.equal(springAt(0, JELLY), 0);
  assert.equal(springAt(-1, JELLY), 0);
  assert.ok(springAt(0.004, JELLY) < 0.01, "처음에는 천천히 움직인다");
  assert.ok(Math.abs(springAt(springTime(JELLY), JELLY) - 1) < 0.01);
});

test("반 번 출렁인 때에 정한 만큼 지나친다", () => {
  const top = springAt(1 / (2 * JELLY.hz), JELLY);
  assert.ok(Math.abs(top - 1.4) < 1e-9);
  // 그보다 더 지나치는 때는 없다
  for (let t = 0; t < 2; t += 0.005) assert.ok(springAt(t, JELLY) <= top + 1e-9);
});

test("덜 지나치게 하면 더 빨리 멈춘다", () => {
  assert.ok(springTime({ hz: 2.5, over: 0.05 }) < springTime(JELLY));
});

test("모습들은 고르게 이어지고 멈춘 모습으로 끝난다", () => {
  const frames = springFrames(0.5, (t) => t, "멈춤");
  assert.equal(frames.length, 31);
  assert.equal(frames[0], 0);
  assert.ok(Math.abs(frames[15] - 0.25) < 1e-9);
  assert.equal(frames.at(-1), "멈춤");
});

test("표로 만들어도 붙어 있다가 떠나서 1 에 선다", () => {
  const { inputRange, at } = springTrack(JELLY, 0.2, 1);
  assert.deepEqual([inputRange[0], inputRange[1], inputRange.at(-1)], [0, 0.2, 1]);
  assert.deepEqual([at[0], at[1], at.at(-1)], [0, 0, 1]);
  inputRange.slice(1, -1).forEach((when, i) => assert.ok(Math.abs(at[i + 1] - springAt(when - 0.2, JELLY)) < 1e-9));
});
