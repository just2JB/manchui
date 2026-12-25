import assert from "node:assert/strict";
import { test } from "node:test";
import { feelBySize } from "./jelly.js";

test("누르는 느낌은 크기를 보고 고른다", () => {
  assert.equal(feelBySize(40, 40), "icon", "뒤로 가기 단추");
  assert.equal(feelBySize(72, 34), "chip", "이용 수칙 단추");
  assert.equal(feelBySize(345, 48), "wide", "가로로 긴 단추 · 메뉴 한 줄");
  assert.equal(feelBySize(345, 200), "card", "명함 · 팀 카드");
});

test("좁은 칸에 들어간 높은 카드도 카드로 눌린다", () => {
  assert.equal(feelBySize(160, 90), "card");
});
