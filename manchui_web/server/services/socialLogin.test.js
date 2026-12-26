/** Apple 로그인: 보내는 주소 · 서명한 비밀값 · 받은 사람 정보 · 계정 변경 알림. Apple 서버는 흉내 낸다 */
const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const APPLE = "https://appleid.apple.com";
const key = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
Object.assign(process.env, {
  SERVER_URL: "https://api.example.com",
  KAKAO_REDIRECT_URI: "",
  FORMATION_APPLE_SERVICE_ID: "com.example.web",
  FORMATION_APPLE_TEAM_ID: "TEAM123456",
  FORMATION_APPLE_KEY_ID: "KEY1234567",
  // 호스팅 서비스에는 줄바꿈을 \n 두 글자로 넣기도 한다
  FORMATION_APPLE_PRIVATE_KEY: key.privateKey.export({ type: "pkcs8", format: "pem" }).replace(/\n/g, "\\n"),
});
const { providers, fetchProfile } = require("./socialLogin");

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

/** fetch 를 바꿔치고, 보낸 것을 돌려준다 */
function fakeFetch(body) {
  const sent = [];
  global.fetch = async (url, init = {}) => {
    sent.push({ url, form: Object.fromEntries(new URLSearchParams(init.body || "")) });
    return new Response(typeof body === "string" ? body : JSON.stringify(body));
  };
  return sent;
}

const idToken = (claims) =>
  jwt.sign({ iss: APPLE, aud: "com.example.web", sub: "a1", nonce: "n", email: "Me@Example.com", email_verified: "true", ...claims }, "x");

test("Apple 로 보내는 주소: 이름 · 이메일을 받으려면 POST 로 돌려받는다", () => {
  const url = new URL(providers.apple.authorizeUrl({ state: "s", nonce: "n" }));
  assert.equal(url.origin + url.pathname, `${APPLE}/auth/authorize`);
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    client_id: "com.example.web",
    redirect_uri: "https://api.example.com/api/formation-auth/apple/callback",
    response_type: "code",
    response_mode: "form_post",
    scope: "name email",
    state: "s",
    nonce: "n",
  });
});

test("Apple 에서 받은 사람: 키로 서명한 비밀값을 보내고, 이름은 처음 올 때만 있다", async () => {
  const sent = fakeFetch({ id_token: idToken(), refresh_token: "r1" });
  const user = JSON.stringify({ name: { firstName: "길동", lastName: "홍" } });
  assert.deepEqual(await fetchProfile("apple", { code: "c", nonce: "n", user }), {
    id: "a1",
    name: "홍길동",
    email: "me@example.com",
    refreshToken: "r1",
  });
  const [{ url, form }] = sent;
  assert.equal(url, `${APPLE}/auth/token`);
  assert.deepEqual([form.code, form.client_id, form.grant_type], ["c", "com.example.web", "authorization_code"]);
  const secret = jwt.verify(form.client_secret, key.publicKey, { algorithms: ["ES256"], audience: APPLE, complete: true });
  assert.equal(secret.header.kid, "KEY1234567");
  assert.deepEqual([secret.payload.iss, secret.payload.sub], ["TEAM123456", "com.example.web"]);

  const named = async (value) => (await fetchProfile("apple", { code: "c", nonce: "n", user: value })).name;
  assert.equal(await named(JSON.stringify({ name: { firstName: "Maria", lastName: "Ruiz" } })), "Maria Ruiz");
  assert.equal(await named(JSON.stringify({ name: { firstName: "Maria", lastName: null } })), "Maria");
  for (const none of [undefined, "", "{", "null", "{}"]) assert.equal(await named(none), "이름 없음");
});

test("남의 것이거나 다른 로그인의 id_token 은 받지 않는다", async () => {
  for (const wrong of [{ aud: "com.other" }, { nonce: "other" }, { iss: "https://evil.example" }]) {
    fakeFetch({ id_token: idToken(wrong) });
    await assert.rejects(fetchProfile("apple", { code: "c", nonce: "n" }), /unexpected id_token/);
  }
  fakeFetch({ id_token: idToken({ email_verified: false }) });
  assert.equal((await fetchProfile("apple", { code: "c", nonce: "n" })).email, null);
});

test("계정을 지울 때 Apple 연결을 끊는다. 답에는 본문이 없다", async () => {
  const sent = fakeFetch("");
  await providers.apple.unlink({ appleRefreshToken: "r1" });
  assert.equal(sent[0].url, `${APPLE}/auth/revoke`);
  assert.deepEqual([sent[0].form.token, sent[0].form.token_type_hint], ["r1", "refresh_token"]);
  await providers.apple.unlink({});
  assert.equal(sent.length, 1);
});

test("계정 변경 알림은 Apple 이 서명하고 우리 앱 앞으로 온 것만 읽는다", async () => {
  const signer = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  fakeFetch({ keys: [{ ...signer.publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] });
  const event = { type: "consent-revoked", sub: "a1", event_time: 1 };
  const sign = (claims = {}, privateKey = signer.privateKey, keyid = "k1") =>
    jwt.sign({ iss: APPLE, aud: "com.just2jb.formation", events: JSON.stringify(event), ...claims }, privateKey, { algorithm: "RS256", keyid });
  const { readNotice } = providers.apple;
  assert.deepEqual(await readNotice(sign()), event);
  assert.deepEqual(await readNotice(sign({ aud: "com.example.web", events: event })), event);
  await assert.rejects(readNotice(sign({ aud: "com.other" })), /audience/);
  await assert.rejects(readNotice(sign({ iss: "https://evil.example" })), /issuer/);
  await assert.rejects(readNotice(sign({}, other.privateKey)), /signature/);
  await assert.rejects(readNotice(sign({}, other.privateKey, "k2")), /unknown key/);
  await assert.rejects(readNotice(sign({ events: undefined })), /no event/);
  await assert.rejects(readNotice(jwt.sign({ iss: APPLE, aud: "com.just2jb.formation", events: event }, "k1", { keyid: "k1" })));
  for (const bad of [undefined, "", "x.y.z", {}]) await assert.rejects(readNotice(bad));
});
