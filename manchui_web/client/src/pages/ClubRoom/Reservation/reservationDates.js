/**
 * 예약 화면과 관리자 예약 화면이 함께 쓰는 날짜 함수.
 * 날짜 키는 서버에 저장하는 모양 그대로 'YYYY-MM-DD' (기기 시각 기준).
 */

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function formatDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** 그날 0시 (달력 칸의 지난 날 판별용) */
export function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** 'YYYY-MM-DD' 가 오늘보다 앞인지. 같은 모양의 날짜 키는 글자 순서가 곧 날짜 순서다. 모양이 다르면 false */
export function isPastDateKey(dateKey, todayKey) {
  return DATE_KEY_RE.test(String(dateKey ?? "")) && dateKey < todayKey;
}

/** 고른 시간들이 끊김 없이 이어지는지 (예약은 한 구간만) */
export function isConsecutiveHours(hours) {
  if (hours.length <= 1) return true;
  const s = [...hours].sort((a, b) => a - b);
  for (let i = 1; i < s.length; i++) {
    if (s[i] !== s[i - 1] + 1) return false;
  }
  return true;
}
