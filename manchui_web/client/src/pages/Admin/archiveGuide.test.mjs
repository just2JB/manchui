import test from "node:test";
import assert from "node:assert/strict";
import { checklistText, guideToText, hasGuide, parseDday, textToGuide, todoDate, todoDays } from "./archiveGuide.js";

const guide = {
  facts: [{ label: "장소", value: "노천극장" }],
  todos: [{ offset: -21, text: "곡장 모집", who: "임원진" }, { offset: 0, text: "공연", who: "" }, { offset: 3, text: "정산", who: "총무" }],
  budget: [{ item: "대관", amount: "10만 원", note: "" }],
  lessons: [{ issue: "음원을 늦게 받았다", next: "D-7에 마감" }],
};

test("글로 바꿨다가 되돌려도 같다", () => {
  assert.deepEqual(textToGuide(guideToText({ guide })), { guide, error: "" });
});

test("D-day 읽기", () => {
  assert.deepEqual(["D-21", "d - 3", "D-day", "당일", "D+2", "21일 전", ""].map(parseDday), [-21, -3, 0, 0, 2, null, null]);
});

test("형식이 틀린 줄은 저장하지 않고 알린다", () => {
  const { guide: out, error } = textToGuide({ todos: "3주 전 | 곡장 모집" });
  assert.equal(out, null);
  assert.match(error, /3주 전 \| 곡장 모집/);
});

test("새 행사 날짜로 할 일 날짜 계산", () => {
  assert.equal(todoDate(-21, "2027-05-18"), "2027-04-27");
  assert.equal(todoDate(-21, ""), "");
  assert.equal(checklistText("봄 축제", guide.todos.slice(0, 1), "2027-05-18"), "봄 축제 준비 체크리스트\n- [ ] 2027-04-27 (D-21) 곡장 모집 · 임원진");
});

test("같은 날 묶기 · 빈 양식 확인", () => {
  assert.deepEqual(todoDays([{ offset: 0, text: "b" }, { offset: -1, text: "a" }, { offset: 0, text: "c" }]).map((d) => [d.offset, d.items.length]), [[-1, 1], [0, 2]]);
  assert.equal(hasGuide({}), false);
  assert.equal(hasGuide({ guide }), true);
});
