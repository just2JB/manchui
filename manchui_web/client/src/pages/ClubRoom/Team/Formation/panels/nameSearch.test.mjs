import assert from "node:assert/strict";
import { test } from "node:test";
import { nameMatches } from "./nameSearch.js";

test("이름의 일부로 찾는다", () => {
  assert.equal(nameMatches("김서준", "서준"), true);
  assert.equal(nameMatches("김서준", "민"), false);
  assert.equal(nameMatches("Jiwoo", "JI"), true);
});

test("초성으로 찾는다", () => {
  assert.equal(nameMatches("김서준", "ㄱㅅㅈ"), true);
  assert.equal(nameMatches("김서준", "ㅅ ㅈ"), true);
  assert.equal(nameMatches("김서준", "ㅈㅅ"), false);
});

test("초성과 글자를 섞으면 글자 그대로만 견준다", () => {
  assert.equal(nameMatches("김서준", "김ㅅ"), false);
});

test("빈 말이면 모두, 이름이 없으면 걸리지 않는다", () => {
  assert.equal(nameMatches("김서준", "  "), true);
  assert.equal(nameMatches(undefined, "ㄱ"), false);
});
