/** 동아리방에서 대형 웹으로 바로 들어가기. DB 자리에는 메모리 흉내를 끼운다 */
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.JWT_ACCESS_SECRET = "test-access";
process.env.JWT_REFRESH_SECRET = "test-refresh";
process.env.CLIENT_URL = "https://www.club.example";

const { store } = require("../fakeRefreshToken");
const found = (value) => ({ select: () => ({ lean: async () => value }), lean: async () => value });
const users = { m1: { _id: "m1", username: "하늘" }, m2: { _id: "m2", username: "바다" } };
const accounts = {};
const fake = (path, exports) => {
  const id = require.resolve(path);
  require.cache[id] = { id, filename: id, loaded: true, exports };
};
const spent = new Set();
fake("../../models/User", { findById: (id) => found(users[id] ?? null) });
fake("../../models/FormationAccount", { findById: async (id) => accounts[id] ?? null });
fake("../oneTimeTicket", { spendTicket: async ({ nonce }) => !spent.has(nonce) && Boolean(spent.add(nonce)) });

const { issueTokenPair, revokeRefreshToken } = require("../tokens");
const { startFormationSession, resumeFormationSession, readFormationToken } = require("./session");
const { giveTicket, isFromClub, enter } = require("./clubEntry");

const CLUB = "https://club.example/";
/** 브라우저 하나. 응답이 두는 쿠키를 다음 요청에 싣는다 */
function browser() {
  const cookies = {};
  const res = {
    options: null,
    cookie: (name, value, options) => ((cookies[name] = value), (res.options = options)),
    clearCookie: (name) => delete cookies[name],
  };
  return { cookies, res, go: (body) => enter({ body, cookies: { ...cookies } }, res) };
}
/** 동아리방에 로그인하고 표를 받는다 */
async function clubLogin(userId, remember = true) {
  const { refreshToken } = await issueTokenPair({ _id: userId, email: `${userId}@example.com` }, { remember });
  return { refreshToken, ticket: () => giveTicket(userId, refreshToken) };
}
const ask = (name, now = null) => (error) => {
  assert.deepEqual([error.status, error.extra.ask], [409, { name, now }]);
  return true;
};
const expired = (error) => error.status === 401;

beforeEach(() => {
  store.rows = [];
  spent.clear();
  Object.keys(accounts).forEach((id) => delete accounts[id]);
});

test("동아리방에서 바로 오면 묻지 않고 들어가고, 표는 한 번만 쓴다", async () => {
  const club = await clubLogin("m1");
  const ticket = await club.ticket();
  const web = browser();
  const { accessToken, account, club: site } = await web.go({ ticket, from: CLUB });
  assert.equal(site, "https://www.club.example");
  assert.deepEqual(account, { _id: "m1", name: "하늘", member: true, home: "https://www.club.example/club" });
  assert.equal(readFormationToken(accessToken).memberId, "m1");
  assert.equal(readFormationToken(accessToken).accountId, undefined);

  await assert.rejects(browser().go({ ticket, from: CLUB }), expired);
  assert.equal((await resumeFormationSession(web)).memberId, "m1");
});

test("표는 그 사람이 로그인한 브라우저에만 준다", async () => {
  const club = await clubLogin("m1");
  assert.equal(await giveTicket("m2", club.refreshToken), null);
  assert.equal(await giveTicket("m1", undefined), null);
  assert.equal(await giveTicket("m1", "없는 토큰"), null);
  // 대형 웹으로 넘어가 생긴 로그인으로는 표를 또 받을 수 없다
  const web = browser();
  await web.go({ ticket: await club.ticket(), from: CLUB });
  assert.equal(await giveTicket("m1", Object.values(web.cookies)[0]), null);
});

test("동아리방에서 로그아웃하면 넘어온 로그인도 끝나고, 그 전에 받은 표도 못 쓴다", async () => {
  const club = await clubLogin("m1");
  const web = browser();
  await web.go({ ticket: await club.ticket(), from: CLUB });
  const late = await club.ticket();
  await revokeRefreshToken(club.refreshToken);
  assert.equal(await resumeFormationSession(web), null);
  await assert.rejects(browser().go({ ticket: late, from: CLUB }), expired);
  assert.equal(store.rows.length, 0);
});

test("로그인 유지를 고르지 않았으면 대형 웹의 쿠키도 브라우저를 닫을 때 지워진다", async () => {
  for (const remember of [false, true]) {
    const web = browser();
    await web.go({ ticket: await (await clubLogin("m1", remember)).ticket(), from: CLUB });
    assert.equal(web.res.options.maxAge > 0, remember);
    (await resumeFormationSession(web)).commit(web.res);
    assert.equal(web.res.options.maxAge > 0, remember);
  }
});

test("동아리방에서 바로 온 것이 아니면 누구의 계정인지 먼저 묻는다", async () => {
  const ticket = await (await clubLogin("m1")).ticket();
  const web = browser();
  for (const from of [undefined, "", "https://evil.example/", "https://club.example.evil.example/", { a: 1 }]) {
    await assert.rejects(web.go({ ticket, from }), ask("하늘"));
  }
  assert.deepEqual(web.cookies, {});
  // 물어보는 동안 표는 그대로 남아 있다
  assert.equal((await web.go({ ticket, from: "", sure: true })).account.name, "하늘");
});

test("이미 들어와 있던 사람이 다시 오면 묻지 않고, 예전 로그인을 이어 쓴다", async () => {
  const club = await clubLogin("m1");
  const web = browser();
  await web.go({ ticket: await club.ticket(), from: CLUB });
  await web.go({ ticket: await club.ticket(), from: "" });
  assert.equal(store.rows.filter((row) => row.parentFamily).length, 1);
});

test("동아리방에 새로 로그인하고 들어오면 새 로그인을 따른다: 새 로그인에서 로그아웃하면 끝난다", async () => {
  const web = browser();
  await web.go({ ticket: await (await clubLogin("m1", true)).ticket(), from: CLUB });
  const again = await clubLogin("m1", false);
  await web.go({ ticket: await again.ticket(), from: "" });
  assert.equal(web.res.options.maxAge, undefined);
  assert.equal(store.rows.filter((row) => row.parentFamily).length, 1);
  await revokeRefreshToken(again.refreshToken);
  assert.equal(await resumeFormationSession(web), null);
});

test("다른 사람이 로그인해 있으면 묻고, 바꾸면 앞사람의 로그인을 끝낸다", async () => {
  const web = browser();
  await web.go({ ticket: await (await clubLogin("m2")).ticket(), from: CLUB });
  const before = { cookies: { ...web.cookies } };
  const ticket = await (await clubLogin("m1")).ticket();
  await assert.rejects(web.go({ ticket, from: CLUB }), ask("하늘", "바다"));
  assert.equal((await web.go({ ticket, from: CLUB, sure: true })).account.name, "하늘");
  assert.equal(await resumeFormationSession(before), null);
});

test("대형 앱 계정으로 로그인해 있으면: 연동한 사람은 그 계정 그대로, 아니면 묻는다", async () => {
  const account = (id, manchuiUserId) => ({ _id: id, name: `계정 ${id}`, manchuiUserId, providers: [] });
  accounts.a1 = account("a1", "m1");
  accounts.a2 = account("a2", null);
  const ticketOf = async () => (await clubLogin("m1")).ticket();

  const linked = browser();
  await startFormationSession(linked.res, "a1");
  const kept = await linked.go({ ticket: await ticketOf(), from: CLUB });
  assert.equal(kept.account._id, "a1");
  assert.equal(readFormationToken(kept.accessToken).accountId, "a1");

  const other = browser();
  await startFormationSession(other.res, "a2");
  await assert.rejects(other.go({ ticket: await ticketOf(), from: CLUB }), ask("하늘", "계정 a2"));
  assert.equal((await resumeFormationSession(other)).accountId, "a2");
  // 이름이 없는 계정이라고 묻지 않고 바꾸지 않는다
  accounts.a2.name = "";
  await assert.rejects(other.go({ ticket: await ticketOf(), from: CLUB }), ask("하늘", ""));
});

test("없어진 계정, 고친 표, 표가 없는 요청은 받지 않는다", async () => {
  const web = browser();
  const { ticket } = await clubLogin("m1");
  const good = await ticket();
  for (const bad of [undefined, "", "a.b.c", `${good}x`, { good }]) {
    await assert.rejects(web.go({ ticket: bad, from: CLUB, sure: true }), expired);
  }
  const gone = users.m1;
  delete users.m1;
  await assert.rejects(web.go({ ticket: good, from: CLUB, sure: true }), expired);
  users.m1 = gone;
});

test("동아리방 주소가 적혀 있지 않으면 바로 왔다고 보지 않는다", () => {
  assert.equal(isFromClub("https://club.example/", {}), false);
  assert.equal(isFromClub("https://www.club.example/club/team", { CLIENT_URL: "https://club.example/" }), true);
  assert.equal(isFromClub("http://club.example/", { CLIENT_URL: "https://club.example/" }), false);
});
