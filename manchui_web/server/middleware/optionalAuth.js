const { getAccessToken } = require("../utils/getToken");
const { verifyAccessToken } = require("../utils/tokens");

/**
 * 토큰이 있으면 검증해 req.userId(ObjectId 문자열) 설정, 없거나 무효면 null.
 * 앱이 헤더로 보낸 토큰이 만료된 경우만 401: 비로그인으로 답하면 화면이 토큰을 새로 받을 때를 모른다.
 * (쿠키에 남은 만료 토큰은 비로그인으로 본다. 로그인 없이 여는 공개 화면이 막히지 않게)
 */
function optionalAuth(req, res, next) {
  req.userId = null;
  const token = getAccessToken(req);
  if (!token) return next();
  try {
    const decoded = verifyAccessToken(token);
    req.userId = decoded.userId;
  } catch (error) {
    if (
      error?.name === "TokenExpiredError" &&
      req.headers?.authorization?.startsWith("Bearer ")
    ) {
      return res.status(401).json({ message: "로그인 시간이 지났습니다. 다시 시도해 주세요." });
    }
    req.userId = null;
  }
  next();
}

module.exports = optionalAuth;
