/** 대형 앱 계정의 로그인에서 DB 없이 확인할 수 있는 규칙 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");

process.env.JWT_ACCESS_SECRET = "test-access";
process.env.JWT_REFRESH_SECRET = "test-refresh";
process.env.SERVER_URL = "https://api.example.com/";
process.env.FORMATION_GOOGLE_CLIENT_ID = "google-client";
process.env.FORMATION_KAKAO_REST_API_KEY = "kakao-key";
delete process.env.KAKAO_REDIRECT_URI;

const { allowedReturn, isChallenge, matchesChallenge, withParams, sendOut, sendBack } = require("./appReturn");
const { signFor, readFor } = require("../purposeToken");
const { buildActor, isSelf } = require("./actor");
const { signFormationToken, readFormationToken } = require("./session");
const { signAccessToken, verifyAccessToken } = require("../tokens");
const { providers, providerOf } = require("../../services/socialLogin");

test("앱으로 돌아가는 주소는 정해 둔 것만 받는다", () => {
  // yeogi 는 예전에 깔린 앱의 주소
  for (const app of ["com.just2jb.formation://auth", "yeogi://auth"]) assert.equal(allowedReturn(app, {}), app);
  const env = { FORMATION_APP_RETURN_URLS: "exp://127.0.0.1:8081/--/auth, http://localhost:8081/auth" };
  assert.equal(allowedReturn("http://localhost:8081/auth", env), "http://localhost:8081/auth");
  for (const bad of ["exp://1.2.3.4:8081/--/auth", "com.just2jb.formation://auth.evil", "com.just2jb://auth", "https://evil.example", "", undefined, ["yeogi://auth"]]) {
    assert.equal(allowedReturn(bad, env), null);
  }
  assert.equal(allowedReturn("", {}), null);
  // 대형 웹
  const web = { CLIENT_URL: "https://site.example/", CLIENT_URLS: "https://preview.example" };
  assert.equal(allowedReturn("https://site.example/formation/auth", web), "https://site.example/formation/auth");
  assert.equal(allowedReturn("https://preview.example/formation/auth", web), "https://preview.example/formation/auth");
  for (const bad of ["https://site.example/", "https://site.example/formation/auth?x=1", "https://evil.example/formation/auth", "/formation/auth"]) {
    assert.equal(allowedReturn(bad, web), null);
  }
});

/** 보낸 것을 적어 두는 가짜 응답. userAgent: 물어본 브라우저 */
function reply(userAgent) {
  const got = { headers: {} };
  const res = {
    req: { get: (name) => (name === "user-agent" ? userAgent : undefined) },
    set: (key, value) => ((got.headers[key] = value), res),
    type: (value) => ((got.type = value), res),
    send: (body) => ((got.body = body), res),
    redirect: (url) => ((got.url = url), res),
  };
  return { res, got };
}
const WEB = "https://site.example/formation/auth";
const APP = "com.just2jb.formation://auth";

test("로그인하러 갈 때: 앱이 연 빈 창에는 화면을 먼저 보이고, 웹은 바로 보낸다", () => {
  const to = "https://login.example/authorize?a=1&state=x.y";
  const web = reply();
  sendOut(web.res, WEB, to, "카카오");
  assert.deepEqual([web.got.url, web.got.body], [to, undefined]);

  for (const returnUrl of [APP, "exp://127.0.0.1:8081/--/auth"]) {
    const app = reply();
    sendOut(app.res, returnUrl, to, "카카오");
    assert.equal(app.got.url, undefined);
    assert.equal(app.got.headers["Cache-Control"], "no-store");
    assert.ok(app.got.body.includes('http-equiv="refresh" content="0;url=https://login.example/authorize?a=1&amp;state=x.y"'));
    assert.ok(app.got.body.includes("카카오 로그인으로 이동 중"));
    // 이 화면에서 앱으로 돌아가는 단추는 없다: 아직 로그인하지 않았다
    assert.ok(!app.got.body.includes("<a ") && !app.got.body.includes("<script"));
  }
  const english = reply();
  sendOut(english.res, APP, to, "카카오", "en");
  assert.ok(english.got.body.includes('<html lang="en">') && english.got.body.includes("Opening Kakao sign-in"));
  assert.ok(!/[가-힣]/.test(english.got.body));
});

test("앱으로는 단추가 있는 화면으로, 웹으로는 바로 돌려보낸다", () => {
  const web = reply();
  sendBack(web.res, WEB, { ticket: "a.b" });
  assert.deepEqual([web.got.url, web.got.body], [`${WEB}?ticket=a.b`, undefined]);

  const app = reply();
  sendBack(app.res, APP, { ticket: "a.b" });
  assert.equal(app.got.url, undefined);
  assert.equal(app.got.headers["Cache-Control"], "no-store");
  assert.ok(app.got.body.includes(`http-equiv="refresh" content="0;url=${APP}?ticket=a.b"`));
  assert.ok(app.got.body.includes(`<a href="${APP}?ticket=a.b">앱으로 돌아가기</a>`));
  assert.ok(app.got.body.includes("<h1>로그인했어요</h1>"));
  assert.ok(!app.got.body.includes("<script"));

  const failed = reply();
  sendBack(failed.res, APP, { error: '<b>"안 됨"</b>' });
  assert.ok(failed.got.body.includes("<h1>&lt;b&gt;&quot;안 됨&quot;&lt;/b&gt;</h1>"));
  assert.ok(!failed.got.body.includes("<b>"));
});

test("안드로이드에서는 웹으로도 화면을 거쳐 돌려보낸다: 바로 보내면 설치해 둔 웹앱의 창에서 열린다", () => {
  const android = reply("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/159.0.0.0 Mobile Safari/537.36");
  sendBack(android.res, WEB, { ticket: "a.b" });
  assert.equal(android.got.url, undefined);
  assert.ok(android.got.body.includes(`http-equiv="refresh" content="0;url=${WEB}?ticket=a.b"`));
  assert.ok(android.got.body.includes(`<a href="${WEB}?ticket=a.b">계속하기</a>`));
  // 로그인하러 갈 때는 다른 사이트로 나가는 것이라 바로 보낸다
  const out = reply("Android");
  sendOut(out.res, WEB, "https://login.example/", "구글");
  assert.equal(out.got.url, "https://login.example/");
});

test("로그인 결과를 시작한 화면의 말로 알린다", () => {
  const app = reply();
  sendBack(app.res, APP, { ticket: "a.b" }, "en");
  assert.ok(app.got.body.includes('<html lang="en">'));
  assert.ok(app.got.body.includes("Back to the app"));
  assert.ok(!/[가-힣]/.test(app.got.body));
  const web = reply();
  sendBack(web.res, WEB, { error: "로그인을 취소했어요." }, "en");
  assert.equal(web.got.url, `${WEB}?error=Sign-in+was+canceled.`);
});

test("표는 비밀값을 가진 앱만 쓸 수 있다", () => {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  assert.ok(isChallenge(challenge));
  assert.ok(matchesChallenge(verifier, challenge));
  assert.ok(!matchesChallenge(crypto.randomBytes(32).toString("base64url"), challenge));
  assert.ok(!matchesChallenge(challenge, challenge));
  assert.ok(!matchesChallenge(undefined, challenge));
  assert.ok(!matchesChallenge(verifier, undefined));
  assert.ok(!matchesChallenge("short", crypto.createHash("sha256").update("short").digest("base64url")));
});

test("용도가 다른 토큰은 읽지 않는다", () => {
  const token = signFor("formation_ticket", { accountId: "a" }, "3m");
  assert.equal(readFor("formation_ticket", token).accountId, "a");
  assert.equal(readFor("formation_web_link", token), null);
  assert.equal(readFor("formation_ticket", signFor("formation_ticket", {}, -1)), null);
  assert.equal(readFor("formation_ticket", { $ne: null }), null);
});

test("대형 앱 토큰과 만취 토큰은 서로 통하지 않는다", () => {
  const app = signFormationToken("a1");
  const user = signAccessToken({ _id: "u1", email: "a@example.com" });
  assert.equal(readFormationToken(app).accountId, "a1");
  assert.equal(readFormationToken(user), null);
  assert.throws(() => verifyAccessToken(app));
  assert.equal(verifyAccessToken(user).userId, "u1");
});

test("연동한 두 계정은 한 사람으로 본다", () => {
  const alone = buildActor({ kind: "account", accountId: "a1" });
  assert.deepEqual([alone.id, alone.memberId, alone.authorId, alone.ids], ["a1", null, "a1", ["a1"]]);
  const app = buildActor({ kind: "account", accountId: "a1", userId: "u1" });
  const web = buildActor({ kind: "user", accountId: "a1", userId: "u1" });
  // 새 대형의 주인은 로그인한 계정, 만든 사람 이름은 만취 계정
  assert.deepEqual([app.id, web.id, app.authorId, web.authorId], ["a1", "u1", "u1", "u1"]);
  for (const id of ["a1", "u1"]) assert.ok(isSelf(app, id) && isSelf(web, id));
  assert.ok(!isSelf(alone, "u1"));
  assert.ok(!isSelf(alone, null));
});

test("구글 · 카카오로 보내는 주소", () => {
  const google = new URL(providers.google.authorizeUrl({ state: "s", nonce: "n" }));
  assert.equal(google.host, "accounts.google.com");
  assert.equal(google.searchParams.get("redirect_uri"), "https://api.example.com/api/formation-auth/google/callback");
  assert.equal(google.searchParams.get("nonce"), "n");
  // 폼으로 돌려받는다: 주소로 받으면 설치한 만취 웹이 열린다
  assert.ok(google.searchParams.get("response_mode") === "form_post" && providers.google.formPost);
  const kakao = new URL(providers.kakao.authorizeUrl({ state: "s" }));
  assert.equal(kakao.host, "kauth.kakao.com");
  assert.equal(kakao.searchParams.get("client_id"), "kakao-key");
  assert.ok(!kakao.searchParams.has("scope") && !kakao.searchParams.has("response_mode") && !providers.kakao.formPost);
  // 카카오 로그인이 이미 쓰는 서버 주소가 있으면 그 주소로
  process.env.KAKAO_REDIRECT_URI = "https://www.example.com/api/auth/kakao/callback";
  const moved = new URL(providers.kakao.authorizeUrl({ state: "s" }));
  assert.equal(moved.searchParams.get("redirect_uri"), "https://www.example.com/api/formation-auth/kakao/callback");
  assert.equal(providerOf("constructor"), null);
});

test("주소에 값 붙이기", () => {
  assert.equal(withParams(APP, { ticket: "a b" }), `${APP}?ticket=a+b`);
  assert.equal(withParams("http://x/y?a=1", { b: "2" }), "http://x/y?a=1&b=2");
});
