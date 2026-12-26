const crypto = require("crypto");

/**
 * 구글 · 카카오 · Apple 로그인에서 앱(대형 웹도 같다)으로 돌아가는 길.
 *
 * 앱은 창을 열기 전에 비밀값(verifier)을 만들어 갖고 있고, 서버에는 그 지문(challenge)만 보낸다.
 * 돌아갈 때 주는 표(ticket)에는 그 지문이 들어 있어, 시작한 앱만 표를 로그인으로 바꿀 수 있다 (PKCE 와 같은 방법).
 * 그래서 남이 보낸 로그인 주소를 눌러도 보낸 사람이 표를 쓸 수 없고, 다른 앱이 주소를 가로채도 소용없다.
 */
const APP_URL = "yeogi://auth";

const WEB_PATH = "/formation/auth";

/** 돌아갈 수 있는 주소: 앱, 대형 웹. 개발할 때 쓰는 주소(exp:// · localhost)는 FORMATION_APP_RETURN_URLS 에 적은 것만 */
function allowedReturn(raw, env = process.env) {
  const list = (key) => (env[key] || "").split(",").map((url) => url.trim().replace(/\/$/, "")).filter(Boolean);
  const web = [...list("CLIENT_URL"), ...list("CLIENT_URLS")].map((origin) => origin + WEB_PATH);
  const allowed = [APP_URL, ...web, ...list("FORMATION_APP_RETURN_URLS")];
  return typeof raw === "string" && allowed.includes(raw) ? raw : null;
}

const isChallenge = (value) => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

function matchesChallenge(verifier, challenge) {
  if (typeof verifier !== "string" || verifier.length < 43 || verifier.length > 128 || !isChallenge(challenge)) return false;
  const got = crypto.createHash("sha256").update(verifier).digest("base64url");
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(challenge));
}

function withParams(url, params) {
  return `${url}${url.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;
}

module.exports = { allowedReturn, isChallenge, matchesChallenge, withParams };
