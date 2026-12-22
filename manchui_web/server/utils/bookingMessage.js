const WEEK = "일월화수목금토";

/**
 * 문자로 예약하는 연습실의 예약 문자. 양식의 {날짜} {시간} {방} {인원} 을 채운다.
 *   "{날짜} {시간} 중앙 {방} {인원}명" → "12/23(수) 16-18시 중앙 E10 10명"
 */
function bookingMessage(template, { date, startHour, endHour, room, people }) {
  if (!template) return "";
  const [, month, day] = date.split("-").map(Number);
  const values = {
    날짜: `${month}/${day}(${WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()]})`,
    시간: `${startHour}-${endHour}시`,
    방: room,
    인원: String(people),
  };
  return template.replace(/\{(날짜|시간|방|인원)\}/g, (_, key) => values[key]);
}

module.exports = { bookingMessage };
