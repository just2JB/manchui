import { categoryOf, generationKey, generationLabel, groupOf } from "./archiveCatalogData.js";
import { branchOf } from "./archiveBranches.js";

/**
 * 행사 흐름: 같은 행사(묶음)의 기수별 기록을 '행사 첫날 = D-day' 로 맞춰 겹쳐 본다.
 * 작년 이맘때: 1년 전 같은 무렵에 올린 공지 · 열린 행사.
 * 날짜는 모두 "YYYY-MM-DD" 문자열 (시간대 영향 없게 UTC 로만 계산).
 */

const DAY = 86400000;
export const isDateKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));
const utc = (key) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));
const keyOf = (ms) => new Date(ms).toISOString().slice(0, 10);

export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY);
export const addDays = (key, days) => keyOf(utc(key) + days * DAY);

/** 2025-02-29 처럼 없는 날은 그달 마지막 날로 */
export const shiftYears = (key, years) => {
  const y = Number(key.slice(0, 4)) + years;
  const m = Number(key.slice(5, 7));
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d = Math.min(Number(key.slice(8, 10)), last);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export const ddayLabel = (offset) => (offset === 0 ? "D-day" : offset < 0 ? `D${offset}` : `D+${offset}`);

/** 행사 기준 구간 (len: 행사 첫날부터 마지막 날까지 일수, 하루짜리는 0) */
export const PHASES = [
  { key: "early", label: "8주보다 전", range: "~ D-57", test: (o) => o < -56 },
  { key: "w8", label: "4~8주 전", range: "D-56 ~ D-29", test: (o) => o >= -56 && o < -28 },
  { key: "w4", label: "2~4주 전", range: "D-28 ~ D-15", test: (o) => o >= -28 && o < -14 },
  { key: "w2", label: "1~2주 전", range: "D-14 ~ D-8", test: (o) => o >= -14 && o < -7 },
  { key: "w1", label: "1주 안", range: "D-7 ~ D-1", test: (o) => o >= -7 && o < 0 },
  { key: "during", label: "행사 중", range: "", test: (o, len) => o >= 0 && o <= len },
  { key: "after", label: "끝난 뒤", range: "", test: (o, len) => o > len },
];
export const phaseOf = (offset, len = 0) => PHASES.find((phase) => phase.test(offset, len)) ?? PHASES.at(-1);

const byGeneration = (a, b) => {
  const ga = Number(a.event.generation);
  const gb = Number(b.event.generation);
  if (Number.isFinite(ga) && Number.isFinite(gb) && ga !== gb) return gb - ga;
  if (Number.isFinite(ga) !== Number.isFinite(gb)) return Number.isFinite(ga) ? -1 : 1;
  return b.start.localeCompare(a.start);
};

/**
 * 한 묶음(같은 행사)의 기록들 → 기수별 줄 · 구간별 목록.
 * 첫날이 없는 기록과 날짜 없는 항목은 흐름에서 빼고 개수만 센다.
 */
export const groupFlow = (events) => {
  let skipped = 0;
  const rows = [];
  for (const event of events) {
    const start = event.startDate || event.eventDate || "";
    if (!isDateKey(start)) {
      skipped += 1;
      continue;
    }
    const end = isDateKey(event.endDate) && event.endDate >= start ? event.endDate : start;
    const len = daysBetween(start, end);
    const notices = [];
    for (const notice of event.notices ?? []) {
      if (!isDateKey(notice.date)) {
        skipped += 1;
        continue;
      }
      const offset = daysBetween(start, notice.date);
      notices.push({ notice, offset, branch: branchOf(notice), phase: phaseOf(offset, len).key });
    }
    notices.sort((a, b) => a.offset - b.offset);
    rows.push({ event, start, end, len, notices, key: generationKey(event), label: generationLabel(generationKey(event)) });
  }
  rows.sort(byGeneration);

  const offsets = rows.flatMap((row) => [0, row.len, ...row.notices.map((n) => n.offset)]);
  const week = 7;
  const min = rows.length ? Math.floor(Math.min(-14, ...offsets) / week) * week : -14;
  const max = rows.length ? Math.ceil(Math.max(7, ...offsets.map((o) => o + 1)) / week) * week : 7;
  const span = max - min;
  const step = span > 120 ? 28 : span > 56 ? 14 : 7;
  const ticks = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);

  const multiDay = rows.some((row) => row.len > 0);
  const phases = PHASES.map((phase) => ({
    ...phase,
    label: phase.key === "during" && !multiDay ? "행사 당일" : phase.label,
    items: rows
      .flatMap((row) => row.notices.filter((n) => n.phase === phase.key).map((n) => ({ ...n, row })))
      .sort((a, b) => a.offset - b.offset || byGeneration(a.row, b.row)),
  })).filter((phase) => phase.items.length);

  return { rows, phases, min, max, ticks, skipped };
};

/**
 * 작년 이맘때: 오늘 기준 before 일 전 ~ after 일 뒤를 1년 전으로 옮겨, 그 무렵의 공지 · 행사.
 * 작년에 아무것도 없으면 2년 전, 3년 전 … 순으로 처음 찾은 해.
 */
export const aroundThisTime = (events, todayKey, { before = 7, after = 30, maxYears = 3 } = {}) => {
  for (let yearsAgo = 1; yearsAgo <= maxYears; yearsAgo += 1) {
    const from = shiftYears(addDays(todayKey, -before), -yearsAgo);
    const to = shiftYears(addDays(todayKey, after), -yearsAgo);
    const items = [];
    for (const event of events) {
      const start = isDateKey(event.startDate) ? event.startDate : "";
      const notices = (event.notices ?? [])
        .filter((n) => isDateKey(n.date) && n.date >= from && n.date <= to)
        .map((notice) => ({ notice, offset: start ? daysBetween(start, notice.date) : null }))
        .sort((a, b) => a.notice.date.localeCompare(b.notice.date));
      const eventIn = Boolean(start) && start >= from && start <= to;
      if (!notices.length && !eventIn) continue;
      items.push({ event, start, eventIn, notices, first: notices[0]?.notice.date ?? start });
    }
    if (items.length) {
      items.sort((a, b) => a.first.localeCompare(b.first));
      return { yearsAgo, from, to, items };
    }
  }
  return { yearsAgo: 0, from: "", to: "", items: [] };
};

/** 두 기수 이상 기록이 있는 묶음 (반복 행사) */
export const recurringGroups = (events) => {
  const groups = new Map();
  for (const event of events) {
    const name = groupOf(event);
    if (!groups.has(name)) groups.set(name, { name, category: categoryOf(event), generations: new Set(), latest: "" });
    const group = groups.get(name);
    if (event.generation != null) group.generations.add(String(event.generation));
    const start = event.startDate || "";
    if (start > group.latest) group.latest = start;
  }
  return [...groups.values()]
    .filter((group) => group.generations.size >= 2)
    .map((group) => ({ ...group, generations: group.generations.size }))
    .sort((a, b) => b.generations - a.generations || b.latest.localeCompare(a.latest));
};

export const todayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
