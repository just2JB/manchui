const { currentHourKst, todayKeyKst } = require("./scheduleDate");

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 달력에 있는 날짜인지 (2026-12-99, 2026-02-30 같은 값은 거절) */
function isRealDateKey(date) {
  if (typeof date !== "string" || !DATE_KEY_RE.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === date;
}

/**
 * 날짜·시간 형식 검증 (클라이언트 값을 그대로 믿지 않고 서버에서 한 번 더 확인)
 * @returns {{ ok: true, hours: number[] } | { ok: false, message: string }}
 */
function validateDateAndHours(date, time, now = Date.now()) {
  if (!isRealDateKey(date)) {
    return { ok: false, message: "날짜 형식이 올바르지 않습니다." };
  }
  const today = todayKeyKst(now);
  if (date < today) {
    return { ok: false, message: "지난 날짜는 예약할 수 없습니다." };
  }
  if (!Array.isArray(time) || time.length === 0 || time.length > 24) {
    return { ok: false, message: "예약할 시간을 선택해 주세요." };
  }
  const hours = [...new Set(time.map(Number))].sort((a, b) => a - b);
  if (hours.some((h) => !Number.isInteger(h) || h < 0 || h > 23)) {
    return { ok: false, message: "시간 형식이 올바르지 않습니다." };
  }
  for (let i = 1; i < hours.length; i++) {
    if (hours[i] !== hours[i - 1] + 1) {
      return { ok: false, message: "연속된 시간만 예약할 수 있습니다." };
    }
  }
  // 14시 58분에 고른 15시를 15시 1분에 보내는 경우가 있어 지금 시각이 속한 칸은 받아 준다
  if (date === today && hours[0] < currentHourKst(now)) {
    return { ok: false, message: "지난 시간은 예약할 수 없습니다." };
  }
  return { ok: true, hours };
}

module.exports = { validateDateAndHours };
