/**
 * JWT 비밀키 설정 점검 (서버 시작 때 한 번).
 * 액세스 토큰과 refresh · 가입 · 카카오 토큰은 서로 다른 비밀키를 쓰는 게 좋다.
 * 둘 다 JWT_SECRET 하나로 대체되면 한쪽 키가 새도 다른 쪽 토큰까지 위조될 수 있다.
 * 비밀키 값은 절대 로그에 남기지 않는다.
 */
function getJwtSecretWarnings(env = process.env) {
  const trim = (v) => String(v || "").trim();
  const access = trim(env.JWT_ACCESS_SECRET);
  const refresh = trim(env.JWT_REFRESH_SECRET);
  const shared = trim(env.JWT_SECRET);
  const warnings = [];

  if (!access && !shared) {
    warnings.push("JWT_ACCESS_SECRET 이 없습니다. 로그인 토큰을 만들 수 없습니다.");
  } else if (!access) {
    warnings.push("JWT_ACCESS_SECRET 이 없어 JWT_SECRET 으로 대체합니다.");
  }
  if (!refresh && !shared) {
    warnings.push("JWT_REFRESH_SECRET 이 없습니다. 가입 · 카카오 토큰을 만들 수 없습니다.");
  } else if (!refresh) {
    warnings.push("JWT_REFRESH_SECRET 이 없어 JWT_SECRET 으로 대체합니다.");
  }
  const effectiveAccess = access || shared;
  const effectiveRefresh = refresh || shared;
  if (effectiveAccess && effectiveAccess === effectiveRefresh) {
    warnings.push("액세스 토큰과 refresh 토큰이 같은 비밀키를 씁니다. 서로 다른 값으로 설정해 주세요.");
  }
  return warnings;
}

function logJwtSecretStatus(env = process.env) {
  const warnings = getJwtSecretWarnings(env);
  for (const message of warnings) {
    console.warn(`[auth] WARNING: ${message}`);
  }
}

module.exports = { getJwtSecretWarnings, logJwtSecretStatus };
