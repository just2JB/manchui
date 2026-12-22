/** { startHour: 19, endHour: 21 } → "19-21시" (endHour 는 끝나는 시각) */
export const timeLabel = ({ startHour, endHour }) => `${startHour}-${endHour}시`;
