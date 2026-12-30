const crypto = require("crypto");
const { inLang } = require("./english");
const { showLoginPage } = require("./loginPage");
const { ownWebUrl } = require("./webUrl");

/**
 * 구글 · 카카오 · Apple 로그인에서 앱(대형 웹도 같다)으로 돌아가는 길.
 *
 * 앱은 창을 열기 전에 비밀값(verifier)을 만들어 갖고 있고, 서버에는 그 지문(challenge)만 보낸다.
 * 돌아갈 때 주는 표(ticket)에는 그 지문의 지문(mark)이 들어 있어, 시작한 앱만 표를 쓸 수 있다 (PKCE 와 같은 방법).
 * 그래서 남이 보낸 로그인 주소를 눌러도 보낸 사람이 표를 쓸 수 없고, 다른 앱이 주소를 가로채도 소용없다.
 * 지문을 그대로 적지 않는 까닭: 표를 읽은 다른 앱이 그 지문으로 자기 표를 만들어 시작한 앱에 넣을 수 있다.
 */

/** 앱의 주소. yeogi 는 예전에 깔린 앱의 것이다: 같은 이름을 쓰는 다른 앱이 깔려 있으면 폰이 어느 앱으로 돌아갈지 묻는다 */
const APP_URLS = ["com.just2jb.formation://auth", "yeogi://auth"];

/** 동아리방 사이트 안에 있는 대형 웹 */
const WEB_PATH = "/formation/auth";

/** 돌아갈 수 있는 주소: 앱, 대형 웹. 개발할 때 쓰는 주소(exp:// · localhost)는 FORMATION_APP_RETURN_URLS 에 적은 것만 */
function allowedReturn(raw, env = process.env) {
  const list = (key) => (env[key] || "").split(",").map((url) => url.trim().replace(/\/$/, "")).filter(Boolean);
  const web = [...list("CLIENT_URL"), ...list("CLIENT_URLS")].map((origin) => origin + WEB_PATH);
  const own = ownWebUrl(env);
  const allowed = [...APP_URLS, ...web, ...(own ? [`${own}/auth`] : []), ...list("FORMATION_APP_RETURN_URLS")];
  return typeof raw === "string" && allowed.includes(raw) ? raw : null;
}

const isChallenge = (value) => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

const markOf = (text) => crypto.createHash("sha256").update(text).digest("base64url");

/** 표에 적힌 mark 가 이 비밀값의 것인지 */
function matchesMark(verifier, mark) {
  if (typeof verifier !== "string" || verifier.length < 43 || verifier.length > 128 || !isChallenge(mark)) return false;
  return crypto.timingSafeEqual(Buffer.from(markOf(markOf(verifier))), Buffer.from(mark));
}

function withParams(url, params) {
  return `${url}${url.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;
}

/** 대형 웹이 보낸 사람인지: 보던 화면이 창에 남아 있어 바로 보내도 된다. 앱은 방금 연 빈 창이다 */
const fromWeb = (returnUrl) => /^https?:/.test(returnUrl);

/** 구글 · 카카오 · Apple 의 로그인 화면으로. connect: 지금 계정에 연결하러 간다 */
function sendOut(res, returnUrl, to, label, { lang = "ko", connect = false } = {}) {
  if (fromWeb(returnUrl)) return res.redirect(to);
  const note = connect ? `FormPlay 계정에 연결할 ${label} 계정 고르기` : `${label} 로그인으로 이동 중`;
  showLoginPage(res, { to, note: inLang(lang, note), lang });
}

/**
 * 로그인을 마치고 웹의 주소로. 안드로이드에서는 화면을 한 번 거친다. 크롬은 로그인 화면을 누른 뒤 이어지는 이동(302)이
 * 폰에 설치해 둔 웹앱의 주소면 그 앱의 창에서 여는데, 우리 화면에서 우리 주소로 가는 것은 보던 탭에 남긴다.
 */
function sendWeb(res, to, title, lang = "ko") {
  if (!/Android/.test(res.req.get("user-agent"))) return res.redirect(to);
  showLoginPage(res, { to, title, button: inLang(lang, "계속하기"), lang });
}

/**
 * 로그인 결과를 들고 시작한 곳으로. params: 로그인할 표(ticket) · 연결할 표(connect) · 보여 줄 글(error, 한국어). lang: 그 글을 옮길 말
 * 연결하러 갔다가 안 됐으면 error 와 빈 connect 를 함께 보낸다: 시작한 곳이 로그인과 구별한다
 * 앱으로는 단추가 있는 화면을 거친다. 안드로이드 크롬은 마지막으로 누른 지 15초쯤 지나면 앱으로 바로 보내지 않는다:
 * 카카오톡에 다녀오거나 비밀번호를 적을 때. 그냥 보내면(302) 로그인을 마치고도 로그인 화면이 그대로 남는다
 */
function sendBack(res, returnUrl, params, lang = "ko") {
  const error = params.error && inLang(lang, params.error);
  const to = withParams(returnUrl, error ? { ...params, error } : params);
  // 연결은 돌아간 앱이 마친다
  const title = error || inLang(lang, params.connect ? "계정을 확인했어요" : "로그인했어요");
  if (fromWeb(returnUrl)) return sendWeb(res, to, title, lang);
  showLoginPage(res, { to, title, button: inLang(lang, "앱으로 돌아가기"), lang });
}

module.exports = { allowedReturn, isChallenge, markOf, matchesMark, withParams, sendOut, sendWeb, sendBack };
