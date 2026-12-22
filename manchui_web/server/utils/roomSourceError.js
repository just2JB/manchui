/** 예약 현황을 읽지 못함 (네이버 예약 · 카카오톡 채널). 화면에는 "확인 못 함"과 message 로 보인다 */
class RoomSourceError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

module.exports = { RoomSourceError };
