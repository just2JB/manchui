const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeGuide } = require("./archiveGuide");

test("빈 값이면 빈 양식", () => {
  assert.deepEqual(normalizeGuide(null), { facts: [], todos: [], budget: [], lessons: [] });
});

test("체크리스트는 날짜순, 잘못된 줄은 버린다", () => {
  const { todos } = normalizeGuide({
    todos: [{ offset: 0, text: "공연" }, { offset: "-21", text: " 곡장  모집 ", who: "임원진" }, { offset: "x", text: "버림" }, { offset: -3, text: "" }, null],
  });
  assert.deepEqual(todos, [{ offset: -21, text: "곡장 모집", who: "임원진" }, { offset: 0, text: "공연", who: "" }]);
});

test("필수 칸이 빈 줄은 버린다", () => {
  const guide = normalizeGuide({ facts: [{ label: "장소" }], budget: [{ item: "대관", amount: "10만 원" }, { item: "간식" }], lessons: [{ next: "일찍 시작" }, {}] });
  assert.equal(guide.facts.length, 0);
  assert.deepEqual(guide.budget, [{ item: "대관", amount: "10만 원", note: "" }]);
  assert.deepEqual(guide.lessons, [{ issue: "", next: "일찍 시작" }]);
});
