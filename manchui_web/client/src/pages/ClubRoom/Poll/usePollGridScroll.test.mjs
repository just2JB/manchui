import test from "node:test";
import assert from "node:assert/strict";
import { pageStep } from "./usePollGridScroll.js";

// 360px 폭 휴대폰: 상자 327px, 상자 끝 ~ 시간 열 끝 + 틈 51px, 날짜 칸 36px + 틈 3px
test("화살표는 다 보이는 날짜 수만큼 넘긴다 (시간 열은 빼고)", () => {
  assert.equal(pageStep({ viewWidth: 327, frozenWidth: 51, pitch: 39 }), 7 * 39);
  assert.equal(pageStep({ viewWidth: 357, frozenWidth: 51, pitch: 39 }), 7 * 39);
});

test("날짜 칸 하나도 다 안 보이는 좁은 폭이라도 한 칸은 넘긴다", () => {
  assert.equal(pageStep({ viewWidth: 80, frozenWidth: 51, pitch: 39 }), 39);
});

test("칸 폭을 못 재면 넘기지 않는다", () => {
  assert.equal(pageStep({ viewWidth: 327, frozenWidth: 51, pitch: 0 }), 0);
  assert.equal(pageStep({ viewWidth: 327, frozenWidth: 51, pitch: Number.NaN }), 0);
});
