import test from "node:test";
import assert from "node:assert/strict";
import { cleanHistory, historyToText, normalizeHistory, parseHistoryText, sortHistory } from "./adminHistoryModel.js";
import { splitAwardHighlights } from "../MainPage/historyHighlight.js";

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

test("글 ↔ 연도 목록: 최근 연도부터 쓰고, 저장은 오래된 연도부터", () => {
  const text = historyToText(base);
  assert.equal(text, "2024\n가을축제 1위 대상\n\n2023\n봄축제 장려상\n\n2012~2022\n창립");
  assert.deepEqual(parseHistoryText(text), { history: normalizeHistory(base), errors: [] });
});

test("연도 줄 · 글머리표 · 빈 줄 · 같은 연도 합치기", () => {
  const { history, errors } = parseHistoryText("2025년\n- 가\n• 나\n\n\n2012-22\n창립\n2025\n* 다\n# 창립 이전\n모임");
  assert.deepEqual(errors, []);
  assert.deepEqual(history, [
    { year: "2012~2022", items: ["창립"] },
    { year: "2025", items: ["가", "나", "다"] },
    { year: "창립 이전", items: ["모임"] },
  ]);
  assert.equal(historyToText([{ year: "창립 이전", items: ["모임"] }]), "# 창립 이전\n모임");
});

test("연도 없이 시작한 줄 · 너무 긴 줄 · 한 해에 너무 많은 줄은 알려 준다", () => {
  const long = parseHistoryText(`가\n2026\n${"x".repeat(201)}`);
  assert.deepEqual(long.errors.map((e) => e.line), [1, 3]);
  const many = parseHistoryText(`2026\n${Array.from({ length: 31 }, (_, i) => `줄 ${i}`).join("\n")}`);
  assert.deepEqual(many.errors, [{ line: 0, message: "2026: 한 해에 30개까지예요" }]);
});

test("굵게: **표시** 는 그대로 굵게, 그 밖은 수상 말만", () => {
  assert.deepEqual(splitAwardHighlights("봄 축제 **ON:STAGE** 3위 장려상"), [
    { text: "봄 축제 ", strong: false },
    { text: "ON:STAGE", strong: true },
    { text: " 3위 ", strong: false },
    { text: "장려상", strong: true },
  ]);
  assert.deepEqual(splitAwardHighlights("**안 닫힘"), [{ text: "**안 닫힘", strong: false }]);
});

test("저장 값: 빈 항목 · 빈 연도는 빠지고 오래된 연도부터", () => {
  const cleaned = cleanHistory([{ year: "2025", items: ["  ", "a "] }, { year: "2023", items: [""] }, { year: "2024", items: ["b"] }]);
  assert.deepEqual(cleaned, [{ year: "2024", items: ["b"] }, { year: "2025", items: ["a"] }]);
});
