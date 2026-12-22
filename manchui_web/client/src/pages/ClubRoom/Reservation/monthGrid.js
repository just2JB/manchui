import { formatDateKey } from "../Team/teamCalendarUtils";

export const WEEK_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

/** 달력 한 달 칸: 1일 앞의 빈 칸(date: null) + 날짜 칸 [{ key: "2026-12-01", date }] */
export function buildMonthGrid(viewMonth) {
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: new Date(year, month, 1).getDay() }, (_, i) => ({ key: `pad-${i}`, date: null }));
  for (let day = 1; day <= lastDate; day += 1) {
    const date = new Date(year, month, day);
    cells.push({ key: formatDateKey(date), date });
  }
  return cells;
}
