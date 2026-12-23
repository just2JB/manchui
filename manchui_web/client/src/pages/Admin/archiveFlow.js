import { categoryOf, generationKey, generationLabel, groupOf } from "./archiveCatalogData.js";

/**
 * 행사 흐름: 같은 행사(묶음)의 기수별 기록을 '행사 첫날 = D-day' 로 맞춰, 같은 일(단계)끼리 한 줄로 본다.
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

const startOfEvent = (event) => [event?.startDate, event?.eventDate].find(isDateKey) ?? "";
const lengthOf = (event, start) => (isDateKey(event?.endDate) && event.endDate > start ? daysBetween(start, event.endDate) : 0);
const localKey = (raw) => {
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? "" : todayKey(date);
};
/** 항목 날짜: 적어 둔 날짜, 없으면 만든 날 */
export const noticeDay = (notice) => (isDateKey(notice?.date) ? notice.date : notice?.createdAt ? localKey(notice.createdAt) : "");

/** 행사 기준 표시: D-21 · D-day · 2일차 · D+3 (끝난 뒤는 마지막 날부터 센다) */
export const relOf = (offset, len = 0) => {
  if (offset == null) return "";
  if (offset < 0) return `D${offset}`;
  if (offset === 0) return "D-day";
  if (offset <= len) return `${offset + 1}일차`;
  return `D+${offset - len}`;
};

/* ---------- 단계: 기수마다 같은 일을 한 줄로 ---------- */
const TAIL = /\s*(?:공지사항|공지글|공지|안내|알림)$/;
/**
 * 단계 이름: 적어 둔 단계, 없으면 제목에서 [말머리] · 기수 · 행사 이름 · '공지/안내' 꼬리를 뺀 것.
 * 예) "[정기공연] 14기 곡장 모집 공지" → "곡장 모집"
 */
export const stepNameOf = (notice, event) => {
  const own = String(notice?.step ?? "").trim();
  if (own) return own;
  const title = String(notice?.title ?? "").trim();
  let name = title
    .replace(/[[(【][^\])】]*[\])】]/g, " ")
    .replace(/\d+(?:\.\d+)?\s*기/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const group = event ? groupOf(event) : "";
  if (group && name.includes(group)) {
    const rest = name.replace(group, " ").replace(/\s+/g, " ").trim();
    if (rest) name = rest;
  }
  const cut = name.replace(TAIL, "").trim();
  if (cut) name = cut;
  return name || title;
};
/** 띄어쓰기 · 가운뎃점 차이는 같은 단계로 */
export const stepKeyOf = (name) => String(name ?? "").toLowerCase().replace(/[\s·・,./:~_-]+/g, "");

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};
const PHASE_INDEX = Object.fromEntries(PHASES.map((phase, index) => [phase.key, index]));

/**
 * 같은 행사(묶음)의 기수별 기록에서 같은 단계끼리 모은다 (다른 기수의 같은 일 · 빠진 단계 찾기).
 * 열: 첫날이 있는 기록 (최근 기수부터). 줄: 단계 (기수마다 같은 일은 한 줄), 보통 하는 때 순.
 * 첫날 없는 기록의 항목 · 날짜 없는 항목은 빼고 개수만 센다.
 */
export const flowTable = (events) => {
  let skipped = 0;
  const columns = [];
  for (const event of events) {
    const start = startOfEvent(event);
    if (!start) {
      skipped += event.notices?.length ?? 0;
      continue;
    }
    columns.push({ key: String(event._id), event, start, len: lengthOf(event, start), label: generationLabel(generationKey(event)) });
  }
  columns.sort(byGeneration);

  const rows = new Map();
  for (const column of columns) {
    for (const notice of column.event.notices ?? []) {
      const day = noticeDay(notice);
      if (!day) {
        skipped += 1;
        continue;
      }
      const name = stepNameOf(notice, column.event);
      const key = stepKeyOf(name) || `id:${notice._id}`;
      let row = rows.get(key);
      if (!row) {
        row = { key, name, named: false, cells: {}, offsets: [], phases: [] };
        rows.set(key, row);
      }
      // 직접 적은 단계 이름이 있으면 그 이름으로 (없으면 최근 기수 제목에서 뽑은 이름)
      if (!row.named && String(notice.step ?? "").trim()) {
        row.name = name;
        row.named = true;
      }
      const offset = daysBetween(column.start, day);
      row.offsets.push(offset);
      row.phases.push(PHASE_INDEX[phaseOf(offset, column.len).key]);
      if (!row.cells[column.key]) row.cells[column.key] = [];
      row.cells[column.key].push({ notice, day, offset, rel: relOf(offset, column.len), event: column.event });
    }
  }

  const list = [...rows.values()].map((row) => {
    for (const items of Object.values(row.cells)) items.sort((a, b) => a.offset - b.offset);
    return {
      key: row.key,
      name: row.name,
      cells: row.cells,
      count: Object.keys(row.cells).length,
      offset: median(row.offsets),
      phase: PHASES[median(row.phases)].key,
    };
  });
  list.sort((a, b) => PHASE_INDEX[a.phase] - PHASE_INDEX[b.phase] || a.offset - b.offset || a.name.localeCompare(b.name, "ko"));

  return { columns, rows: list, skipped };
};

/** 이보다 길게 이어지는 기록(동아리방 · 행정 · 챌린지)이 있으면 D-day 대신 달로 나눈다 */
const LONG_DAYS = 31;

/**
 * 행사 흐름: 가로 칸 = 행사까지 남은 시기(긴 기록은 달), 줄 = 기록, 칸 안 = 그때 올린 항목 (날짜순).
 * 항목마다 자기 날짜로 칸을 정한다 (기수끼리 날짜가 달라도 엉뚱한 시기에 들어가지 않게).
 */
export const flowPhases = (events) => {
  const { columns: records, rows, skipped } = flowTable(events);
  const byMonth = records.some((record) => record.len > LONG_DAYS);
  const multiDay = records.some((record) => record.len > 0);
  const lengths = Object.fromEntries(records.map((record) => [record.key, record.len]));
  const cells = new Map();
  for (const row of rows) {
    for (const [key, list] of Object.entries(row.cells)) {
      for (const item of list) {
        const phase = byMonth ? item.day.slice(5, 7) : phaseOf(item.offset, lengths[key]).key;
        if (!cells.has(phase)) cells.set(phase, {});
        (cells.get(phase)[key] ??= []).push({ ...item, step: row.key });
      }
    }
  }
  const orderOf = (item) => item.event.notices.indexOf(item.notice);
  for (const cell of cells.values()) {
    for (const list of Object.values(cell)) list.sort((a, b) => a.offset - b.offset || orderOf(a) - orderOf(b));
  }
  const phases = byMonth
    ? [...cells.keys()].sort().map((key) => ({ key, label: `${Number(key)}월`, range: "" }))
    : PHASES.filter((phase) => cells.has(phase.key))
      .map(({ key, label, range }) => ({ key, label: key === "during" && !multiDay ? "행사 당일" : label, range }));
  return { records, phases: phases.map((phase) => ({ ...phase, cells: cells.get(phase.key) })), skipped, byMonth };
};

/** 한 칸에서 같은 단계끼리 하나로: 첫 항목 + 나머지 개수 */
export const groupBySteps = (items = []) => {
  const groups = new Map();
  for (const item of items) {
    if (groups.has(item.step)) groups.get(item.step).more += 1;
    else groups.set(item.step, { ...item, more: 0 });
  }
  return [...groups.values()];
};

/** 표에서: 이 항목과 같은 단계인 다른 기수 항목 (최근 기수부터) */
export const sameStepItems = (table, recordId, notice, event) => {
  const key = stepKeyOf(stepNameOf(notice, event));
  const row = key ? table.rows.find((item) => item.key === key) : null;
  if (!row) return [];
  return table.columns
    .filter((column) => column.key !== String(recordId) && row.cells[column.key])
    .map((column) => ({ column, item: row.cells[column.key][0] }));
};

/** 표에서: 이 기록엔 없고 다른 기수엔 있던 단계 (가장 최근 기수 것 하나씩) */
export const missingSteps = (table, recordId) => {
  const id = String(recordId);
  if (!table.columns.some((column) => column.key === id)) return [];
  return table.rows
    .filter((row) => !row.cells[id])
    .map((row) => {
      const column = table.columns.find((item) => row.cells[item.key]);
      return { row, column, item: row.cells[column.key][0] };
    });
};

/**
 * 한 기록의 흐름: 날짜순 항목 + 행사 기준 표시 (첫날이 없으면 날짜만).
 * 날짜 없는 항목은 undated 로 따로.
 */
export const recordFlow = (event) => {
  const start = startOfEvent(event);
  const len = start ? lengthOf(event, start) : 0;
  const items = [];
  const undated = [];
  (event?.notices ?? []).forEach((notice, index) => {
    const day = noticeDay(notice);
    if (!day) {
      undated.push({ notice, index, day: "", offset: null, rel: "", phase: null });
      return;
    }
    const offset = start ? daysBetween(start, day) : null;
    items.push({ notice, index, day, offset, rel: relOf(offset, len), phase: offset == null ? null : phaseOf(offset, len).key });
  });
  items.sort((a, b) => a.day.localeCompare(b.day) || a.index - b.index);
  return { start, end: start ? addDays(start, len) : "", len, items, undated };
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
