import test from "node:test";
import assert from "node:assert/strict";
import { addItem, cleanHistory, moveItem, normalizeHistory, removeItem, renameYear, sortHistory, updateItem } from "./adminHistoryModel.js";

const base = [
  { year: "2024", items: ["가을축제 1위 대상"] },
  { year: "2012~2022", items: ["창립"] },
  { year: "2023", items: ["봄축제 장려상"] },
];

test("연도는 앞 숫자로 자동 정렬, 같은 이름은 합친다", () => {
  assert.deepEqual(sortHistory(base).map((b) => b.year), ["2012~2022", "2023", "2024"]);
  const merged = normalizeHistory([...base, { year: " 2023 ", items: ["유니온 페스타 대표"] }, { year: "", items: ["x"] }]);
  assert.deepEqual(merged.map((b) => [b.year, b.items.length]), [["2012~2022", 1], ["2023", 2], ["2024", 1]]);
});

test("빠른 추가: 있는 연도는 맨 뒤에, 없는 연도는 새로 만들어 제자리에", () => {
  const h = normalizeHistory(base);
  assert.deepEqual(addItem(h, "2024", " 버즈온 개최 ").find((b) => b.year === "2024").items, ["가을축제 1위 대상", "버즈온 개최"]);
  const added = addItem(h, "2026", "봄 축제 3위");
  assert.deepEqual(added.map((b) => b.year), ["2012~2022", "2023", "2024", "2026"]);
  assert.equal(addItem(h, "2026", "   "), h);
});

test("항목 고치기 · 옮기기 · 지우기", () => {
  let h = addItem(normalizeHistory(base), "2023", "두 번째");
  h = moveItem(h, "2023", 1, -1);
  assert.deepEqual(h.find((b) => b.year === "2023").items, ["두 번째", "봄축제 장려상"]);
  assert.deepEqual(moveItem(h, "2023", 0, -1).find((b) => b.year === "2023").items, ["두 번째", "봄축제 장려상"]);
  h = updateItem(h, "2023", 0, "고친 글");
  h = removeItem(h, "2023", 1);
  assert.deepEqual(h.find((b) => b.year === "2023").items, ["고친 글"]);
});

test("연도 이름 바꾸기: 겹치면 합치고 다시 정렬", () => {
  const h = normalizeHistory(base);
  assert.deepEqual(renameYear(h, "2024", "2022").map((b) => b.year), ["2012~2022", "2022", "2023"]);
  const merged = renameYear(h, "2024", "2023");
  assert.deepEqual(merged.find((b) => b.year === "2023").items, ["봄축제 장려상", "가을축제 1위 대상"]);
  assert.equal(merged.length, 2);
});

test("저장 값: 빈 항목 · 빈 연도는 빠지고 오래된 연도부터", () => {
  const cleaned = cleanHistory([{ year: "2025", items: ["  ", "a "] }, { year: "2023", items: [""] }, { year: "2024", items: ["b"] }]);
  assert.deepEqual(cleaned, [{ year: "2024", items: ["b"] }, { year: "2025", items: ["a"] }]);
});
