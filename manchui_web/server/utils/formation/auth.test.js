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

const { allowedReturn, isChallenge, markOf, matchesMark, withParams, sendOut, sendBack } = require("./appReturn");
const { signFor, readFor } = require("../purposeToken");
const { buildActor, isSelf } = require("./actor");
const { signFormationToken, readFormationToken } = require("./session");
const { signAccessToken, verifyAccessToken } = require("../tokens");
const { providers, providerOf } = require("../../services/socialLogin");
const FormationAccount = require("../../models/FormationAccount");
const { hasLogin, findOrCreateAccount, connectRefusal, describeAccount } = require("./accounts");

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
  sendOut(english.res, APP, to, "카카오", { lang: "en" });
  assert.ok(english.got.body.includes('<html lang="en">') && english.got.body.includes("Opening Kakao sign-in"));
  assert.ok(!/[가-힣]/.test(english.got.body));

  // 이미 로그인한 앱에서 연결하러 갈 때는 로그인이라고 하지 않는다
  const connect = reply();
  sendOut(connect.res, APP, to, "카카오", { connect: true });
  assert.ok(connect.got.body.includes("FormPlay 계정에 연결할 카카오 계정 고르기"));
  assert.ok(!connect.got.body.includes("카카오 로그인으로 이동 중"));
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

test("연결하러 다녀온 결과는 로그인과 다른 이름으로 보낸다", () => {
  const app = reply();
  sendBack(app.res, APP, { connect: "a.b" });
  assert.ok(app.got.body.includes(`<a href="${APP}?connect=a.b">`) && app.got.body.includes("<h1>계정을 확인했어요</h1>"));
  // 안 됐을 때도 시작한 곳이 로그인과 구별한다
  const web = reply();
  sendBack(web.res, WEB, { connect: "", error: "연결을 취소했어요." }, "en");
  const back = new URL(web.got.url).searchParams;
  assert.deepEqual([back.get("connect"), back.get("error"), back.get("ticket")], ["", "Connecting was canceled.", null]);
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
  const mark = markOf(challenge);
  assert.ok(isChallenge(mark) && matchesMark(verifier, mark));
  assert.ok(!matchesMark(crypto.randomBytes(32).toString("base64url"), mark));
  // 주소에 보이는 지문이나 표에 적힌 것만 알아서는 쓸 수 없다
  for (const seen of [challenge, mark]) assert.ok(!matchesMark(seen, mark) && !matchesMark(verifier, markOf(mark)));
  assert.ok(!matchesMark(verifier, challenge));
  assert.ok(!matchesMark(undefined, mark));
  assert.ok(!matchesMark(verifier, undefined));
  assert.ok(!matchesMark("short", markOf(markOf("short"))));
});

test("용도가 다른 토큰은 읽지 않는다", () => {
  const token = signFor("formation_ticket", { accountId: "a" }, "3m");
  assert.equal(readFor("formation_ticket", token).accountId, "a");
  // 연결할 표로 로그인하거나, 로그인할 표로 연결할 수 없다
  for (const other of ["formation_web_link", "formation_connect_ticket", "formation_login"]) assert.equal(readFor(other, token), null);
  assert.equal(readFor("formation_ticket", signFor("formation_connect_ticket", { accountId: "a" }, "3m")), null);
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
  // 대형 웹을 따로 열면 로그인은 그 웹으로, 만취 마이페이지의 연동은 그대로 만취 웹으로 돌아온다
  process.env.FORMATION_WEB_URL = "https://form.example/";
  for (const name of Object.keys(providers)) {
    const backTo = (more) => new URL(providers[name].authorizeUrl({ state: "s", nonce: "n", ...more })).searchParams.get("redirect_uri");
    assert.equal(backTo(), `https://form.example/api/formation-auth/${name}/callback`);
    assert.equal(backTo({ club: true }), `https://www.example.com/api/formation-auth/${name}/callback`);
  }
  delete process.env.FORMATION_WEB_URL;
  assert.equal(providerOf("constructor"), null);
});

test("표를 받은 뒤에 연결을 풀었으면 그 표는 쓸 수 없다", () => {
  const who = markOf("g1");
  assert.ok(hasLogin({ googleId: "g1" }, "google", who));
  // 풀었거나, 풀고 다른 구글 계정을 연결했다
  for (const account of [{ kakaoId: "k1" }, { kakaoId: "k1", googleId: "g2" }]) assert.ok(!hasLogin(account, "google", who));
  assert.ok(!hasLogin({ googleId: "g1" }, "google", undefined));
});

test("연결하려고 로그인만 한 계정은 가입한 것으로 치지 않는다", async (t) => {
  const mine = { googleId: "g1", email: "a@example.com" };
  const saved = [];
  const same = (account, where) => Object.entries(where).every(([key, value]) => account[key] === value);
  t.mock.method(FormationAccount, "findOne", async ({ $or, ...where }) =>
    $or ? [mine, ...saved].find((account) => !account.connectUntil && $or.some((one) => same(account, one))) : saved.find((account) => same(account, where)),
  );
  t.mock.method(FormationAccount, "create", async (fields) => {
    const account = { ...fields, deleteOne: async () => saved.splice(saved.indexOf(account), 1) };
    saved.push(account);
    return account;
  });
  const kakao = { id: "k1", name: "가", email: "a@example.com" };

  // 이메일이 같아도 연결할 표를 받아야 하므로 만든다. 그만두면 저절로 지워진다
  assert.ok((await findOrCreateAccount("kakao", kakao, { connecting: true })).connectUntil > Date.now() + 10 * 60 * 1000);
  // 그만둔 뒤에 그것으로 로그인하면, 빈 계정에 들어가지 않고 전처럼 알려 준다
  await assert.rejects(findOrCreateAccount("kakao", kakao), /구글로 가입한 계정/);
  assert.equal(saved.length, 0);
  // 이메일이 다르면 새로 가입한 것이고, 지워지지 않는다
  await findOrCreateAccount("kakao", { ...kakao, email: "b@example.com" }, { connecting: true });
  const joined = await findOrCreateAccount("kakao", { ...kakao, name: "이름 없음", email: "b@example.com" });
  assert.ok(saved.length === 1 && saved[0] === joined && !("connectUntil" in joined));
  // 이름을 처음 한 번만 주는 회사가 있어서, 지운 것의 이름을 이어 쓴다
  assert.equal(joined.name, "가");
});

test("합칠 수 없는 계정은 까닭을 알려 준다", () => {
  const google = { googleId: "g1" };
  const kakao = { kakaoId: "k1" };
  assert.equal(connectRefusal(google, kakao, "kakao"), null);
  assert.equal(connectRefusal(google, { ...kakao, appleId: "a1" }, "kakao"), null);
  assert.equal(connectRefusal({ ...google, manchuiUserId: "u1" }, kakao, "kakao"), null);
  // 이 계정에 다른 카카오가 이미 있다
  assert.match(connectRefusal({ ...google, kakaoId: "k2" }, kakao, "kakao"), /이미 다른 카카오 계정/);
  // 카카오로 쓰던 계정에 다른 구글이 있다: 하나를 버리게 된다
  assert.match(connectRefusal(google, { ...kakao, googleId: "g2" }, "kakao"), /구글 연결을 먼저/);
  assert.match(connectRefusal({ ...google, manchuiUserId: "u1" }, { ...kakao, manchuiUserId: "u2" }, "kakao"), /동아리 계정/);
});

test("연결한 회사마다 어느 계정인지 보인다", async () => {
  const seen = async (account) => (await describeAccount({ _id: "a1", name: "가", email: null, ...account })).logins;
  // 예전 계정에는 회사별 이메일이 없다: 회사가 하나면 계정의 것이다
  assert.deepEqual(await seen({ googleId: "g1", email: "a@example.com" }), { google: "a@example.com" });
  assert.deepEqual(await seen({ kakaoId: "k1", name: "나" }), { kakao: "나" });
  const both = { googleId: "g1", googleEmail: "a@example.com", googleName: "가", kakaoId: "k1", kakaoName: "나" };
  assert.deepEqual(await seen({ ...both, email: "a@example.com" }), { google: "a@example.com", kakao: "나" });
});

test("합쳐져 없어진 계정들을 알려 준다: 그 계정으로 쓰던 기기가 이어받는다", async () => {
  const seen = async (account) => (await describeAccount({ _id: "a1", googleId: "g1", ...account })).merged;
  assert.deepEqual(await seen({}), []);
  assert.deepEqual(await seen({ mergedIds: ["b1", "c1"] }), ["b1", "c1"]);
});

test("주소에 값 붙이기", () => {
  assert.equal(withParams(APP, { ticket: "a b" }), `${APP}?ticket=a+b`);
  assert.equal(withParams("http://x/y?a=1", { b: "2" }), "http://x/y?a=1&b=2");
});
