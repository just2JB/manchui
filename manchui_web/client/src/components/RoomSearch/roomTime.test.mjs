import assert from "node:assert/strict";
import { test } from "node:test";
import { pickHours } from "./roomTime.js";

test("시간 막대: 시작 칸을 누르고 끝 칸을 누르면 그 사이를 모두 고른다", () => {
  assert.deepEqual(pickHours([], 19), [19]);
  assert.deepEqual(pickHours([19], 21), [19, 20, 21]);
  assert.deepEqual(pickHours([19, 20], 22), [19, 20, 21, 22]);
});

test("시간 막대: 고른 구간 안이나 앞쪽을 누르면 다시 고른다", () => {
  assert.deepEqual(pickHours([19], 19), []);
  assert.deepEqual(pickHours([19, 20, 21], 20), [20]);
  assert.deepEqual(pickHours([19, 20], 17), [17]);
});
