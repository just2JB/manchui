/** 방 정보를 적는 말: 관리자의 연습실, 빈 방 찾기 결과, 부원의 연습실 목록이 같이 쓴다 */
export const SHOES_LABEL = { yes: "실내화 있음", no: "실내화 없음" };

/** 추천 인원: "추천 5~8명" · "추천 10명부터" · "추천 4명까지" · 없으면 null */
export function recommendLabel({ recommendFrom: from, recommendTo: to }) {
  if (from && to) return `추천 ${from === to ? from : `${from}~${to}`}명`;
  if (from) return `추천 ${from}명부터`;
  return to ? `추천 ${to}명까지` : null;
}
