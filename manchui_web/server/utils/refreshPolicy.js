/**
 * 로그인 세션을 이어 줄지 정하는 규칙 (DB 없이 테스트할 수 있게 계산만 모아 둔다).
 *
 * 예전에는 새로 고칠 때마다 refresh 토큰을 바꾸고 옛것을 바로 지웠다. 그래서 응답이 오기 전에
 * 새로 고치거나 연결이 끊기면, 브라우저에는 이미 지워진 토큰만 남아 로그인이 풀렸다.
 */
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 로그인 유지: 마지막으로 쓴 때부터 30일. 쓸 때마다 다시 늘어난다 */
const REMEMBER_MS = 30 * DAY;
/** 유지 안 함: 쿠키는 브라우저를 닫을 때 지워지고, 켜 둔 채 안 써도 12시간이면 끝 */
const SESSION_ONLY_MS = 12 * HOUR;
/** 바꾼 지 얼마 안 된 토큰은 그냥 이어 준다 (탭 여러 개, 응답을 못 받고 다시 보낸 경우) */
const ROTATION_GRACE_MS = 2 * MINUTE;

function sessionLifetimeMs(remember) {
  return remember ? REMEMBER_MS : SESSION_ONLY_MS;
}

/** 토큰을 새 것으로 바꾸는 간격. 이보다 어린 토큰은 그대로 쓴다 */
function rotateAfterMs(remember) {
  return remember ? DAY : HOUR;
}

/** remember 값이 없는 건 이 기능 전에 로그인한 기기: 그때는 모두 30일이었다 */
function isRemembered(record) {
  return record?.remember !== false;
}

/** 예전 토큰은 묶음 번호가 없어서 자기 _id 를 묶음 번호로 쓴다 */
function familyIdOf(record) {
  return record.familyId || String(record._id);
}

/**
 * @returns {"keep"|"rotate"|"reissue"|"revoke"|"deny"}
 *  keep    그대로 쓴다
 *  rotate  새 토큰으로 바꾼다
 *  reissue 이미 바꾼 토큰이지만 새 토큰을 다시 준다 (새 토큰을 못 받은 기기)
 *  revoke  새 토큰을 쓰고 있는데 옛 토큰이 또 왔다. 세션을 끊는다
 *  deny    없는 토큰이거나 기간이 끝났다
 */
function decideRefresh(record, { now, successorUsed }) {
  if (!record || record.expiresAt <= now) return "deny";
  if (record.rotatedAt) {
    if (now - record.rotatedAt <= ROTATION_GRACE_MS) return "reissue";
    return successorUsed ? "revoke" : "reissue";
  }
  return now - record.createdAt >= rotateAfterMs(isRemembered(record)) ? "rotate" : "keep";
}

module.exports = {
  REMEMBER_MS,
  SESSION_ONLY_MS,
  ROTATION_GRACE_MS,
  sessionLifetimeMs,
  rotateAfterMs,
  isRemembered,
  familyIdOf,
  decideRefresh,
};
