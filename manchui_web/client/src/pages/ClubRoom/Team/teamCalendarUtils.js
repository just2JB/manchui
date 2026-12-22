import { getMemberDisplayName } from "./teamUtils.js";

const WEEK_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

export { WEEK_LABELS };

export function formatDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function buildMonthGrid(viewMonth) {
  const first = startOfMonth(viewMonth);
  const year = first.getFullYear();
  const month = first.getMonth();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const leading = first.getDay();
  const cells = [];
  for (let i = 0; i < leading; i++) {
    cells.push({ key: `pad-${i}`, date: null });
  }
  for (let day = 1; day <= lastDate; day++) {
    const date = new Date(year, month, day);
    cells.push({ key: formatDateKey(date), date });
  }
  return cells;
}

/** 7칸 단위 주 행 (끝 주 빈 칸 패딩) */
export function buildMonthWeeks(viewMonth) {
  const cells = buildMonthGrid(viewMonth);
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let i = 0; i < trailing; i += 1) {
    cells.push({ key: `pad-end-${i}`, date: null });
  }
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

function groupConsecutiveColumnEntries(entries) {
  if (entries.length === 0) return [];
  const groups = [];
  let start = entries[0];
  let prev = entries[0];
  for (let i = 1; i < entries.length; i += 1) {
    const curr = entries[i];
    if (curr.col === prev.col + 1) {
      prev = curr;
    } else {
      groups.push({ start, end: prev });
      start = curr;
      prev = curr;
    }
  }
  groups.push({ start, end: prev });
  return groups;
}

/** API·레거시 날짜 문자열 → YYYY-MM-DD */
export function normalizeDateKey(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  const dotted = s.replace(/\s/g, "").split(".").filter(Boolean);
  if (dotted.length >= 3) {
    const y = dotted[0];
    const m = String(dotted[1]).padStart(2, "0");
    const d = String(dotted[2]).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return formatDateKey(parsed);
  return null;
}

function isNextCalendarDay(dateKeyA, dateKeyB) {
  const [y, m, d] = dateKeyA.split("-").map(Number);
  const next = new Date(y, m - 1, d + 1);
  return formatDateKey(next) === dateKeyB;
}

export function buildPracticeByDate(practices) {
  const map = new Map();
  if (!Array.isArray(practices)) return map;
  for (const practice of practices) {
    const key = normalizeDateKey(practice?.date);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(practice);
    map.set(key, list);
  }
  return map;
}

/** 다가오는 연습 목록용 시간 표시 */
export function formatPracticeTimeDisplay(time) {
  const raw = String(time ?? "").trim();
  if (!raw) return "시간 미정";
  return raw.replace(/\s*[-–~]\s*/g, " – ");
}

function parsePracticeSortKey(time) {
  const match = String(time ?? "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatUpcomingPracticeDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const week = WEEK_LABELS[date.getDay()];
  return `${m}월 ${d}일 (${week})`;
}

/** 오늘 이후 연습만 날짜·시간 순으로 반환 */
export function getUpcomingPractices(practices, { limit = 6, now = new Date() } = {}) {
  const todayKey = formatDateKey(now);
  const list = (Array.isArray(practices) ? practices : [])
    .map((practice) => ({
      ...practice,
      dateKey: normalizeDateKey(practice?.date),
    }))
    .filter((practice) => practice.dateKey && practice.dateKey >= todayKey)
    .sort((a, b) => {
      if (a.dateKey !== b.dateKey) {
        return a.dateKey.localeCompare(b.dateKey);
      }
      return parsePracticeSortKey(a.time) - parsePracticeSortKey(b.time);
    });

  return limit > 0 ? list.slice(0, limit) : list;
}

/**
 * 연습이 끝났는지 ("14:00–17:00" 의 끝 시각 기준, "00:00" 은 그날 24시).
 * 시간을 읽을 수 없으면 날짜가 지나야 끝난 것으로 본다.
 */
export function isPracticeEnded(practice, now = new Date()) {
  const dateKey = normalizeDateKey(practice?.date);
  if (!dateKey) return false;
  const match = String(practice?.time ?? "").match(
    /(\d{1,2}):(\d{2})\s*[-–~]\s*(\d{1,2}):(\d{2})/,
  );
  if (!match) return dateKey < formatDateKey(now);
  const [startHour, startMinute, endHour, endMinute] = match.slice(1).map(Number);
  const crossesMidnight = endHour * 60 + endMinute <= startHour * 60 + startMinute;
  const [y, m, d] = dateKey.split("-").map(Number);
  const endAt = new Date(y, m - 1, d, endHour + (crossesMidnight ? 24 : 0), endMinute);
  return now >= endAt;
}

/** 연습 생성 URL 쿼리 → 정렬·중복 제거된 날짜 키 배열 */
export function parsePracticeDateKeys(searchParams) {
  const multi = searchParams?.get?.("dates");
  if (multi) {
    return [
      ...new Set(
        multi
          .split(",")
          .map((raw) => normalizeDateKey(raw.trim()))
          .filter(Boolean),
      ),
    ].sort();
  }

  const single = normalizeDateKey(searchParams?.get?.("date"));
  return single ? [single] : [];
}

function buildPracticeMemberIdSet(practice) {
  return new Set(
    (Array.isArray(practice?.members) ? practice.members : []).map((member) =>
      String(member?._id ?? member),
    ),
  );
}

/** "14:00–17:00" → "14-17" (정시는 분 생략, 30분 등은 그대로) */
export function formatPracticeTimeShort(time) {
  const raw = String(time ?? "").trim();
  const match = raw.match(/(\d{1,2}):(\d{2})\s*[-–~]\s*(\d{1,2}):(\d{2})/);
  if (!match) return raw || "시간 미정";
  const part = (hour, minute) => {
    const h = Number(hour);
    return minute === "00" ? String(h) : `${h}:${minute}`;
  };
  const endHour = match[3] === "00" || match[3] === "0" ? "24" : match[3];
  return `${part(match[1], match[2])}-${part(endHour, match[4])}`;
}

/** 클립보드용 한 줄: 11/24(월) 14-17 동방 5명 (불참 철수, 영희) */
export function buildUpcomingPracticeCopyLine(practice, teamMembers = []) {
  const dateKey = normalizeDateKey(practice?.dateKey ?? practice?.date);
  let dateLabel = "—";
  if (dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number);
    const week = WEEK_LABELS[new Date(y, m - 1, d).getDay()];
    dateLabel = `${m}/${d}(${week})`;
  }
  const timeLabel = formatPracticeTimeShort(practice?.time);
  const place = String(practice?.place ?? "").trim();
  const memberIds = buildPracticeMemberIdSet(practice);
  const excludedNames = (Array.isArray(teamMembers) ? teamMembers : [])
    .filter((member) => !memberIds.has(String(member?._id ?? member)))
    .map((member) => getMemberDisplayName(member));

  const parts = [dateLabel, timeLabel];
  if (place && place !== "미확정") parts.push(place);
  parts.push(`${memberIds.size}명`);
  if (excludedNames.length > 0) parts.push(`(불참 ${excludedNames.join(", ")})`);
  return parts.join(" ");
}

/** 앞으로 잡힌 연습 전체를 클립보드용 텍스트로 */
export function buildUpcomingPracticesCopyText(
  practices,
  teamMembers = [],
  options = {},
) {
  const upcoming = getUpcomingPractices(practices, { limit: 0, ...options });
  return upcoming
    .map((practice) => buildUpcomingPracticeCopyLine(practice, teamMembers))
    .join("\n");
}
