/**
 * Access/Refresh 토큰 추출.
 * iOS Safari 등에서 크로스 사이트 쿠키가 막힐 수 있어, access는 Bearer 헤더도 지원.
 */

/** 앱이 보낸 Authorization 헤더를 먼저, 없으면 쿠키 (다른 사이트가 쿠키만 실어 보내는 요청보다 명시한 토큰이 우선) */
function getAccessToken(req) {
  const auth = req.headers?.authorization;
  if (auth && auth.startsWith("Bearer ")) return auth.slice(7);

  const fromAccessCookie = req.cookies?.accessToken;
  if (fromAccessCookie) return fromAccessCookie;

  const fromLegacyCookie = req.cookies?.token;
  if (fromLegacyCookie) return fromLegacyCookie;

  return null;
}

function getRefreshToken(req) {
  return req.cookies?.refreshToken || null;
}

/** @deprecated getAccessToken 사용 */
function getToken(req) {
  return getAccessToken(req);
}

module.exports = getToken;
module.exports.getAccessToken = getAccessToken;
module.exports.getRefreshToken = getRefreshToken;
