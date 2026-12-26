const { normalizeScheduleDate, todayKeyKst } = require("./scheduleDate");

const PLACE_MAX = 40;
const NO_PLACE = "미확정";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 화면이 만드는 모양: "14:00–16:00" (엔대시) */
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)–([01]\d|2[0-3]):([0-5]\d)$/;

/** 실제로 있는 날짜인 YYYY-MM-DD */
function isValidDateKey(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

/** 어제까지의 연습인지 (한국 날짜). 예전 모양 날짜도 맞춰 보고, 읽지 못하는 날짜는 지난 기록으로 본다 */
function isPastPractice(date, today = todayKeyKst()) {
  const day = normalizeScheduleDate(date);
  return !day || day < today;
}

/** 끝이 시작보다 늦은 "HH:MM–HH:MM". 끝 00:00 은 그날 24시 */
function isValidPracticeTime(value) {
  const match = typeof value === "string" ? TIME_RE.exec(value) : null;
  if (!match) return false;
  const [startHour, startMinute, endHour, endMinute] = match.slice(1).map(Number);
  const end = endHour * 60 + endMinute || 24 * 60;
  return end > startHour * 60 + startMinute;
}

/** 장소: 40자까지, 비우면 '미확정' (임원진 장소 배정과 같은 규칙) */
function normalizePlace(value) {
  return String(value ?? "").trim().slice(0, PLACE_MAX) || NO_PLACE;
}

/** 지금 팀원만 남긴다 (나간 사람의 일정 종합 응답이 참석자로 다시 들어오지 않게) */
function keepTeamMembers({ members, memberByHour }, teamMembers) {
  const allowed = new Set((teamMembers ?? []).map(String));
  const keep = (ids) => (ids ?? []).filter((id) => allowed.has(String(id)));
  return {
    members: keep(members),
    memberByHour: (memberByHour ?? []).map((slot) => ({
      ...slot,
      members: keep(slot.members),
    })),
  };
}

module.exports = {
  isValidDateKey,
  isValidPracticeTime,
  isPastPractice,
  normalizePlace,
  keepTeamMembers,
};
