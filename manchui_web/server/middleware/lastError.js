/** 라우트에 닿기 전에 막힌 요청에 보여 줄 말 */
const MESSAGES = {
  400: "요청 내용을 읽지 못했습니다.",
  403: "이 주소에서는 요청할 수 없습니다.",
  413: "보낸 내용이 너무 큽니다.",
};

/**
 * 마지막 오류 처리: 다른 사이트에서 온 요청 · 깨진 본문 · 너무 큰 본문, 라우트가 놓친 오류.
 * express 의 기본 답은 HTML 이고, 설정에 따라 서버 안쪽의 파일 경로까지 보여 준다.
 */
// express 는 인자가 네 개인 것만 오류 처리로 본다
function lastError(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = MESSAGES[error?.status] ? error.status : 500;
  if (status === 500) console.error("unhandled:", req.method, req.path, error?.message);
  res.status(status).json({ message: MESSAGES[status] || "서버에 잠시 문제가 있습니다. 잠시 후 다시 시도해 주세요." });
}

module.exports = lastError;
