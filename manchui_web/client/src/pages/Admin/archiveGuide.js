import { addDays, ddayLabel, isDateKey } from "./archiveFlow.js";

/**
 * 기록의 '내년 참고': 한눈에 보기 · 준비 체크리스트 · 비용 · 아쉬웠던 점.
 * 고칠 때는 한 줄에 하나씩, 칸은 | 로 나눈 글로 다룬다.
 */
const list = (value) => (Array.isArray(value) ? value : []);
const cell = (value) => String(value ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const joinRow = (...cells) => {
  const row = cells.map(cell);
  while (row.length > 1 && !row.at(-1)) row.pop();
  return row.join(" | ");
};

export const guideOf = (event) => ({
  facts: list(event?.guide?.facts),
  todos: list(event?.guide?.todos),
  budget: list(event?.guide?.budget),
  lessons: list(event?.guide?.lessons),
});
export const hasGuide = (event) => Object.values(guideOf(event)).some((rows) => rows.length > 0);

export const guideToText = (event) => {
  const { facts, todos, budget, lessons } = guideOf(event);
  return {
    facts: facts.map((r) => joinRow(r.label, r.value)).join("\n"),
    todos: todos.map((r) => joinRow(ddayLabel(r.offset), r.text, r.who)).join("\n"),
    budget: budget.map((r) => joinRow(r.item, r.amount, r.note)).join("\n"),
    lessons: lessons.map((r) => joinRow(r.issue, r.next)).join("\n"),
  };
};

/** D-21 · D-day · D+3 → 일수. 읽을 수 없으면 null */
export const parseDday = (value) => {
  const s = String(value ?? "").replace(/\s+/g, "").toLowerCase();
  if (s === "d-day" || s === "dday" || s === "당일") return 0;
  const m = s.match(/^d([+-]\d{1,3})$/);
  return m ? Number(m[1]) : null;
};

const linesOf = (text) => String(text ?? "").split("\n").map((line) => line.trim()).filter(Boolean)
  .map((line) => ({ line, cells: line.split("|").map((c) => c.trim()) }));

/** 글 → 저장할 값. 형식이 틀린 줄이 있으면 error 에 알릴 말 */
export const textToGuide = (value) => {
  const guide = { facts: [], todos: [], budget: [], lessons: [] };
  const fail = (name, line) => ({ guide: null, error: `「${name}」에서 이 줄을 읽지 못했어요.\n${line}` });
  for (const { line, cells: [label, ...rest] } of linesOf(value.facts)) {
    if (!label || !rest.join("")) return fail("한눈에 보기", line);
    guide.facts.push({ label, value: rest.join(" / ") });
  }
  for (const { line, cells: [day, text, who = ""] } of linesOf(value.todos)) {
    const offset = parseDday(day);
    if (offset == null || !text) return fail("준비 체크리스트", line);
    guide.todos.push({ offset, text, who });
  }
  for (const { line, cells: [item, amount, note = ""] } of linesOf(value.budget)) {
    if (!item || !amount) return fail("비용", line);
    guide.budget.push({ item, amount, note });
  }
  for (const { cells: [issue, next = ""] } of linesOf(value.lessons)) guide.lessons.push({ issue, next });
  return { guide, error: "" };
};

/** 할 일의 실제 날짜: 새 행사 날짜가 있으면 그 날짜 기준 */
export const todoDate = (offset, eventDate) => (isDateKey(eventDate) ? addDays(eventDate, offset) : "");

/** 같은 날 할 일끼리 묶기 (날짜순) */
export const todoDays = (todos) => {
  const days = new Map();
  for (const todo of [...todos].sort((a, b) => a.offset - b.offset)) {
    if (!days.has(todo.offset)) days.set(todo.offset, []);
    days.get(todo.offset).push(todo);
  }
  return [...days].map(([offset, items]) => ({ offset, items }));
};

/** 단톡방·노션에 붙여 넣을 체크리스트 글 */
export const checklistText = (title, todos, eventDate) => [
  `${title} 준비 체크리스트`,
  ...[...todos].sort((a, b) => a.offset - b.offset).map((todo) => {
    const day = todoDate(todo.offset, eventDate);
    return `- [ ] ${day ? `${day} (${ddayLabel(todo.offset)})` : ddayLabel(todo.offset)} ${todo.text}${todo.who ? ` · ${todo.who}` : ""}`;
  }),
].join("\n");
