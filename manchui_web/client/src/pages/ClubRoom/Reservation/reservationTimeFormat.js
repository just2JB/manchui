/** 시간 눈금 색: 0~12시 주황, 13~24시 흰색 */
export function hourLabelPeriodClass(labelHour) {
  const n = Number(labelHour);
  return n <= 12 ? "reservation__hourLabel--am" : "reservation__hourLabel--pm";
}

/** 슬롯 시각(0~23)이 오전 구간인지 */
export function isAmHourSlot(h) {
  return Number(h) < 12;
}

/**
 * 예약 time 배열(각 정시 슬롯의 시작 시각 0~23)을 "n시~m시"로 표시합니다.
 * 끝 시각은 마지막 슬롯 시작 + 1 (예: [14] → 14시~15시, [14,15] → 14시~16시).
 */
export function formatReservationTimeRange(timeArr) {
  if (!Array.isArray(timeArr) || timeArr.length === 0) return "—";
  const nums = timeArr.map(Number).filter((n) => !Number.isNaN(n));
  if (nums.length === 0) return "—";
  const start = Math.min(...nums);
  const end = Math.max(...nums) + 1;
  return `${start}시~${end}시`;
}

const WEEK_LABELS_KO = ["일", "월", "화", "수", "목", "금", "토"];

/** "2026-10-29" → "10월 29일 (목)" */
export function formatReservationDateLabel(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const w = WEEK_LABELS_KO[new Date(y, m - 1, d).getDay()];
  return `${m}월 ${d}일 (${w})`;
}

/** 오늘 기준 며칠 남았는지: 오늘 · 내일 · D-n */
export function reservationDayBadge(dateKey, now) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  if (!y || !m || !d) return null;
  const base = now instanceof Date ? now : new Date(now ?? Date.now());
  const today = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const diff = Math.round((new Date(y, m - 1, d) - today) / 86400000);
  if (diff < 0) return null;
  if (diff === 0) return { text: "오늘", soon: true };
  if (diff === 1) return { text: "내일", soon: true };
  return { text: `D-${diff}`, soon: false };
}

/** 날짜 → 시작 시각 순 */
export function sortReservationsByDate(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return Math.min(...a.time.map(Number)) - Math.min(...b.time.map(Number));
  });
}
