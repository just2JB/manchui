/** { startHour: 19, endHour: 21 } → "19-21시" (endHour 는 끝나는 시각) */
export const timeLabel = ({ startHour, endHour }) => `${startHour}-${endHour}시`;

/**
 * 시간 막대에서 h 시 칸을 눌렀을 때 고른 시간들 (동방 예약과 같은 규칙).
 * 첫 칸은 시작, 뒤쪽을 누르면 거기까지. 고른 구간 안이나 앞쪽을 누르면 거기서 다시 시작
 */
export function pickHours(selected, h) {
  if (selected.length === 0) return [h];
  const first = selected[0];
  const last = selected[selected.length - 1];
  if (h > last) return Array.from({ length: h - first + 1 }, (_, i) => first + i);
  return selected.length === 1 && h === first ? [] : [h];
}
