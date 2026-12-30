/** 세션 잇기를 DB 없이 확인한다: RefreshToken 모델만 메모리 흉내로 바꿔 끼운다 (fakeRefreshToken.js) */
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.JWT_ACCESS_SECRET = "test-only-secret";
process.env.COOKIE_SAME_SITE = "lax";

const { store, FakeRefreshToken } = require("./fakeRefreshToken");
const {
  issueTokenPair,
  createRefreshToken,
  continueSession,
  findSession,
  revokeRefreshToken,
  revokeOtherSessions,
  setAuthCookies,
} = require("./tokens");

const DAY = 24 * 60 * 60 * 1000;
const user = { _id: "u1", email: "a@example.com" };
const age = (ms) => store.rows.forEach((row) => (row.createdAt = new Date(row.createdAt - ms)));

beforeEach(() => {
  store.rows = [];
});

test("새로 고침을 여러 번 해도 같은 토큰으로 이어진다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  const first = await continueSession(refreshToken);
  const second = await continueSession(refreshToken);
  assert.equal(first.refreshToken, refreshToken);
  assert.equal(second.refreshToken, refreshToken);
  assert.equal(store.rows.length, 1);
});

test("하루가 지나면 새 토큰을 주고 기간이 다시 30일로 늘어난다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  age(2 * DAY);
  const next = await continueSession(refreshToken);
  assert.notEqual(next.refreshToken, refreshToken);
  assert.ok(next.expiresAt - Date.now() > 29.9 * DAY);
  assert.equal((await continueSession(next.refreshToken)).refreshToken, next.refreshToken);
});

test("동시에 두 번 바꾸러 와도 둘 다 로그인된다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  age(2 * DAY);
  const [a, b] = await Promise.all([continueSession(refreshToken), continueSession(refreshToken)]);
  assert.ok(await continueSession(a.refreshToken));
  assert.ok(await continueSession(b.refreshToken));
});

test("새 토큰을 못 받은 기기는 한참 뒤에도 이어지고, 쓰던 세션의 옛 토큰은 끊긴다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  age(2 * DAY);
  await continueSession(refreshToken); // 응답이 사라졌다고 친다
  store.rows[0].rotatedAt = new Date(Date.now() - DAY);
  const again = await continueSession(refreshToken);
  assert.ok(again);

  await continueSession(again.refreshToken); // 새 토큰을 쓰기 시작
  assert.equal(await continueSession(refreshToken), null);
  assert.equal(await continueSession(again.refreshToken), null);
});

test("옛 토큰을 훔쳐 새 토큰을 받아 쓰면, 진짜 기기가 다음에 올 때 둘 다 끊긴다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  age(2 * DAY);
  const mine = await continueSession(refreshToken); // 받았지만 아직 안 쓴 새 토큰
  store.rows[0].rotatedAt = new Date(store.rows[0].rotatedAt - 60 * 60 * 1000);
  const stolen = await continueSession(refreshToken);
  await continueSession(stolen.refreshToken);
  store.rows.filter((row) => row.rotatedAt).forEach((row) => (row.rotatedAt = new Date(row.rotatedAt - 60 * 60 * 1000)));
  assert.equal(await continueSession(mine.refreshToken), null);
  assert.equal(await continueSession(stolen.refreshToken), null);
});

test("새 토큰을 만드는 사이 로그아웃하면 로그인이 되살아나지 않는다", async (t) => {
  const { refreshToken } = await issueTokenPair(user);
  age(2 * DAY);
  const create = FakeRefreshToken.create;
  let logout;
  t.mock.method(FakeRefreshToken, "create", async (doc) => {
    // 로그아웃 요청이 이때 들어온다: 가던 refresh 가 끝난 뒤 새 토큰까지 함께 지운다
    logout ??= revokeRefreshToken(refreshToken);
    return create(doc);
  });
  const next = await continueSession(refreshToken);
  await logout;
  assert.equal(store.rows.length, 0);
  assert.equal(await continueSession(next.refreshToken), null);
});

test("로그아웃은 같은 토큰으로 가던 refresh 가 끝나길 기다린다", async (t) => {
  const { refreshToken } = await issueTokenPair(user);
  age(2 * DAY);
  const create = FakeRefreshToken.create;
  let release;
  const gate = new Promise((r) => (release = r));
  t.mock.method(FakeRefreshToken, "create", async (doc) => {
    await gate;
    return create(doc);
  });
  const refreshing = continueSession(refreshToken);
  const logout = revokeRefreshToken(refreshToken);
  release();
  await Promise.all([refreshing, logout]);
  assert.equal(store.rows.length, 0);
});

test("familyId 가 없는 예전 토큰도 이어지고 로그아웃된다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  store.rows[0].familyId = null;
  delete store.rows[0].remember;
  age(2 * DAY);
  const next = await continueSession(refreshToken);
  assert.equal(next.remember, true);
  await revokeRefreshToken(next.refreshToken);
  assert.equal(store.rows.length, 0);
});

test("로그아웃은 이 기기만, 비밀번호 변경은 다른 기기를 끊는다", async () => {
  const phone = await issueTokenPair(user);
  const laptop = await issueTokenPair(user);
  const tablet = await issueTokenPair(user);
  await revokeRefreshToken(phone.refreshToken);
  assert.equal(await continueSession(phone.refreshToken), null);
  assert.ok(await continueSession(laptop.refreshToken));
  await revokeOtherSessions(user._id, laptop.refreshToken);
  assert.ok(await continueSession(laptop.refreshToken));
  assert.equal(await continueSession(tablet.refreshToken), null);
});

test("로그인 유지를 안 고르면 쿠키에 기간이 없다", async () => {
  const cookies = {};
  const res = { cookie: (name, _value, opts) => (cookies[name] = opts) };
  setAuthCookies(res, await issueTokenPair(user, { remember: false }));
  assert.equal("maxAge" in cookies.refreshToken, false);
  assert.equal("maxAge" in cookies.accessToken, false);
  setAuthCookies(res, await issueTokenPair(user, { remember: true }));
  assert.ok(cookies.refreshToken.maxAge > 29.9 * DAY);
});

test("대형 웹으로 넘어가 생긴 로그인은 그 로그인과 함께 끝나고, 만취 쪽 로그인으로는 못 쓴다", async () => {
  const phone = await issueTokenPair(user);
  const laptop = await issueTokenPair(user);
  const enterFrom = async ({ refreshToken }) =>
    createRefreshToken({ userId: user._id, remember: true, parentFamily: (await findSession(refreshToken)).familyId });
  const fromPhone = await enterFrom(phone);
  const fromLaptop = await enterFrom(laptop);

  assert.equal(await continueSession(fromPhone.refreshToken), null);
  // 하루가 지나 새 토큰으로 바뀌어도 어느 로그인에서 왔는지 남는다
  age(2 * DAY);
  const next = await continueSession(fromPhone.refreshToken, { child: true });
  assert.notEqual(next.refreshToken, fromPhone.refreshToken);
  assert.equal(next.parentFamily, (await findSession(phone.refreshToken)).familyId);
  assert.equal(await continueSession(next.refreshToken), null);

  // 비밀번호 변경: 이 기기에서 넘어간 로그인은 두고 다른 기기의 것은 끊는다
  await revokeOtherSessions(user._id, phone.refreshToken);
  assert.ok(await continueSession(next.refreshToken, { child: true }));
  assert.equal(await continueSession(fromLaptop.refreshToken, { child: true }), null);

  // 대형 웹에서 로그아웃하면 그쪽만, 동아리방에서 로그아웃하면 둘 다 끝난다
  await revokeRefreshToken(next.refreshToken);
  assert.ok(await continueSession(phone.refreshToken));
  const again = await enterFrom(phone);
  await revokeRefreshToken(phone.refreshToken);
  assert.equal(await continueSession(again.refreshToken, { child: true }), null);
  assert.equal(store.rows.length, 0);
});
