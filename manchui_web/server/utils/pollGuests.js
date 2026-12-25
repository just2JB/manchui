/** 주소로 받은 응답 id 가 DB id 모양인지 (poll.js 의 다른 id 검사와 같다) */
const DB_ID = /^[a-f0-9]{24}$/i;

/**
 * 곡장·부곡장이 지울 응답을 고르는 $pull 조건.
 * 게스트 응답만 고른다: 부원 응답은 그 부원 계정의 것이라 곡장이 지우지 않는다.
 * id 모양이 아니면 null (그대로 조회하면 CastError 로 500 이 된다).
 */
function guestResponseMatch(responseId) {
  if (typeof responseId !== "string" || !DB_ID.test(responseId)) return null;
  return { _id: responseId, kind: "guest" };
}

module.exports = { guestResponseMatch };
