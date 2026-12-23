/**
 * 기록의 '내년 참고' (한눈에 보기 · 준비 체크리스트 · 비용 · 아쉬웠던 점) 입력 정리.
 * 빈 줄은 버리고, 길이와 개수를 제한한다.
 */
const LIMITS = { facts: 20, todos: 60, budget: 40, lessons: 30 };
const MAX_OFFSET = 400;

const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const rows = (value, key, map, keep) =>
  (Array.isArray(value) ? value : [])
    .filter((row) => row && typeof row === "object")
    .map(map)
    .filter(keep)
    .slice(0, LIMITS[key]);

function normalizeGuide(raw) {
  const guide = raw && typeof raw === "object" ? raw : {};
  return {
    facts: rows(guide.facts, "facts", (r) => ({ label: text(r.label, 30), value: text(r.value, 300) }), (r) => r.label && r.value),
    todos: rows(
      guide.todos,
      "todos",
      (r) => ({ offset: Math.round(Number(r.offset)), text: text(r.text, 300), who: text(r.who, 30) }),
      (r) => r.text && Number.isFinite(r.offset) && Math.abs(r.offset) <= MAX_OFFSET,
    ).sort((a, b) => a.offset - b.offset),
    budget: rows(
      guide.budget,
      "budget",
      (r) => ({ item: text(r.item, 80), amount: text(r.amount, 80), note: text(r.note, 300) }),
      (r) => r.item && r.amount,
    ),
    lessons: rows(guide.lessons, "lessons", (r) => ({ issue: text(r.issue, 400), next: text(r.next, 400) }), (r) => r.issue || r.next),
  };
}

module.exports = { normalizeGuide };
