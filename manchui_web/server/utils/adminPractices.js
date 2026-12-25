const { isValidDateKey } = require("./practiceInput");
const { normalizeScheduleDate } = require("./scheduleDate");

const NO_PLACE = "미확정";
/** 지금 화면이 저장하는 날짜 모양. 2026년 4월 전에 만든 연습은 "2026- 3- 5" 처럼 들어 있다 */
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DB_ID_RE = /^[a-f0-9]{24}$/i;

/** 관리자 일괄 저장이 받는 연습 id: 모양이 맞는 것만, 같은 id 는 한 번 (찾은 건수와 견주게) */
function readPracticeIds(body) {
  const ids = Array.isArray(body?.practiceIds) ? body.practiceIds : [];
  return [...new Set(ids.map(String).filter((id) => DB_ID_RE.test(id)))];
}

/** updateMany 결과 → 찾은 수 · 실제로 바뀐 수 (드라이버 버전마다 이름이 다르다) */
function bulkCounts(result) {
  return {
    matchedCount: result?.matchedCount ?? result?.n ?? 0,
    updatedCount: result?.modifiedCount ?? result?.nModified ?? 0,
  };
}

/**
 * ?from=YYYY-MM-DD&to=YYYY-MM-DD (그날 포함, 한쪽만 줘도 된다).
 * 둘 다 없으면 period 가 null: 예전 화면처럼 모든 연습을 보낸다.
 */
function parsePracticePeriod(query) {
  const period = {};
  for (const name of ["from", "to"]) {
    const raw = query?.[name];
    if (raw === undefined || raw === "") continue;
    if (!isValidDateKey(raw)) return { period: null, error: "기간을 확인해 주세요." };
    period[name] = raw;
  }
  return { period: period.from || period.to ? period : null, error: "" };
}

/**
 * 기간 조건. date 는 "YYYY-MM-DD" 글자라 글자 비교로 인덱스를 탄다 (한국 날짜 그대로 들어 있다).
 * 예전 모양 날짜는 글자 비교가 맞지 않아 함께 받고 isInPeriod 로 한 번 더 거른다.
 */
function periodFilter({ from, to } = {}) {
  if (!from && !to) return {};
  const range = {};
  if (from) range.$gte = from;
  if (to) range.$lte = to;
  return { $or: [{ date: range }, { date: { $not: DATE_KEY_RE } }] };
}

/** 연습 날짜가 기간 안인지 (예전 모양 날짜도 맞춰서) */
function isInPeriod(date, { from, to } = {}) {
  const key = normalizeScheduleDate(date);
  if (!key) return false;
  return (!from || key >= from) && (!to || key <= to);
}

const isUnsetPlace = (place) => {
  const value = String(place ?? "").trim();
  return !value || value === NO_PLACE;
};

/**
 * 메뉴 숫자: 연습실을 배정하기로 고른 팀(teamIds, 지금 있는 팀만)의 today 이후 연습 가운데 연습실 미정.
 * 관리자 홈 · 연습실 배정 화면이 목록에서 세는 '연습실 미정' 과 같은 규칙
 */
function countUnsetUpcoming(practices, { today, teamIds }) {
  const teams = new Set((teamIds ?? []).map(String));
  return (practices ?? []).filter(
    (practice) =>
      teams.has(String(practice.teamId)) &&
      !practice.teamDeletedAt &&
      isInPeriod(practice.date, { from: today }) &&
      isUnsetPlace(practice.place),
  ).length;
}

module.exports = {
  DB_ID_RE,
  readPracticeIds,
  bulkCounts,
  parsePracticePeriod,
  periodFilter,
  isInPeriod,
  isUnsetPlace,
  countUnsetUpcoming,
};
