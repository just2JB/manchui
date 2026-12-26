const crypto = require("crypto");
const { inLang } = require("./english");
const { showLoginPage } = require("./loginPage");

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

/** 대형 웹이 보낸 사람인지: 보던 화면이 창에 남아 있어 바로 보내도 된다. 앱은 방금 연 빈 창이다 */
const fromWeb = (returnUrl) => /^https?:/.test(returnUrl);

/** 구글 · 카카오 · Apple 의 로그인 화면으로 */
function sendOut(res, returnUrl, to, label, lang = "ko") {
  if (fromWeb(returnUrl)) return res.redirect(to);
  showLoginPage(res, { to, note: inLang(lang, `${label} 로그인으로 이동 중`), lang });
}

/**
 * 로그인 결과를 들고 시작한 곳으로. params: 표(ticket) 또는 보여 줄 글(error, 한국어) · lang: 그 글을 옮길 말
 * 앱으로는 단추가 있는 화면을 거친다. 안드로이드 크롬은 마지막으로 누른 지 15초쯤 지나면 앱으로 바로 보내지 않는다:
 * 카카오톡에 다녀오거나 비밀번호를 적을 때. 그냥 보내면(302) 로그인을 마치고도 로그인 화면이 그대로 남는다
 */
function sendBack(res, returnUrl, params, lang = "ko") {
  const error = params.error && inLang(lang, params.error);
  const to = withParams(returnUrl, error ? { error } : params);
  if (fromWeb(returnUrl)) return res.redirect(to);
  showLoginPage(res, { to, title: error || inLang(lang, "로그인했어요"), button: inLang(lang, "앱으로 돌아가기"), lang });
}

module.exports = { allowedReturn, isChallenge, matchesChallenge, withParams, sendOut, sendBack };
