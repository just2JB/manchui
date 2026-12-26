const crypto = require("crypto");
const { inLang } = require("./english");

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

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ESCAPES[c]);

const PAGE_STYLE = `
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;box-sizing:border-box;padding:24px;background:#0b0b0c;color:#f2f2f3;font:700 20px/1.4 system-ui,sans-serif;text-align:center;word-break:keep-all;animation:in .2s .7s both}
p{margin:0}
a{box-sizing:border-box;width:100%;max-width:360px;padding:14px;border-radius:12px;background:#f2f2f3;color:#0b0b0c;font-size:16px;text-decoration:none}
a:active{opacity:.8}
a:focus-visible{outline:2px solid #f2f2f3;outline-offset:3px}
@keyframes in{from{opacity:0}}`;

/**
 * 앱으로 보내는 화면. 뜨자마자 앱으로 가고, 못 갔으면 단추가 남는다.
 * 안드로이드 크롬은 마지막으로 누른 지 15초쯤 지나면 앱으로 바로 보내지 않는다. 그냥 보내면(302) 로그인을 마치고도
 * 로그인 화면이 그대로 남는다: 카카오톡에 다녀오거나 비밀번호를 적을 때.
 * 스크립트 없이 만든다 (CSP 는 이 화면에 적은 스크립트를 막는다). 바로 돌아갈 때 깜빡이지 않게 글과 단추는 조금 뒤에 보인다
 */
function appReturnPage(url, message, lang) {
  const to = escapeHtml(url);
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta http-equiv="refresh" content="0;url=${to}"><title>${inLang(lang, "로그인")}</title><style>${PAGE_STYLE}</style></head><body><p>${escapeHtml(message)}</p><a href="${to}">${inLang(lang, "앱으로 돌아가기")}</a></body></html>`;
}

/** 로그인 결과를 들고 시작한 곳으로. params: 표(ticket) 또는 보여 줄 글(error, 한국어) · lang: 그 글을 옮길 말 */
function sendBack(res, returnUrl, params, lang = "ko") {
  const error = params.error && inLang(lang, params.error);
  const url = withParams(returnUrl, error ? { error } : params);
  if (/^https?:/.test(returnUrl)) return res.redirect(url);
  res.set("Cache-Control", "no-store").type("html").send(appReturnPage(url, error || inLang(lang, "로그인했어요"), lang));
}

module.exports = { allowedReturn, isChallenge, matchesChallenge, withParams, sendBack };
