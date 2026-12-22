/** 세션 잇기를 DB 없이 확인한다: RefreshToken 모델만 메모리 흉내로 바꿔 끼운다 */
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.JWT_ACCESS_SECRET = "test-only-secret";
process.env.COOKIE_SAME_SITE = "lax";

let rows = [];
let seq = 0;
const same = (a, b) => (a instanceof Date && b instanceof Date ? +a === +b : a === b);
const matches = (row, query) =>
  Object.entries(query).every(([key, want]) => {
    if (key === "$or") return want.some((part) => matches(row, part));
    const got = row[key] ?? null;
    if (want && typeof want === "object" && !(want instanceof Date)) {
      return Object.entries(want).every(([op, value]) =>
        op === "$ne" ? !same(got, value) : op === "$gte" ? got !== null && got >= value : false,
      );
    }
    return same(got, want);
  });
const find = (query) => rows.find((row) => matches(row, query)) ?? null;
const FakeRefreshToken = {
  create: async (doc) => {
    const row = { _id: `t${++seq}`, rotatedAt: null, lastUsedAt: null, createdAt: new Date(), ...doc };
    rows.push(row);
    return row;
  },
  findOne: async (query) => (find(query) ? { ...find(query) } : null),
  findById: async (_id) => (find({ _id }) ? { ...find({ _id }) } : null),
  exists: async (query) => (find(query) ? { _id: find(query)._id } : null),
  updateOne: async (query, { $set }) => Object.assign(find(query) ?? {}, $set),
  updateMany: async (query, { $set }) => {
    rows.filter((row) => matches(row, query)).forEach((row) => Object.assign(row, $set));
  },
  findOneAndUpdate: async (query, { $set }) => {
    const row = find(query);
    return row ? { ...Object.assign(row, $set) } : null;
  },
  deleteMany: async (query) => {
    rows = rows.filter((row) => !matches(row, query));
  },
};
const modelPath = require.resolve("../models/RefreshToken");
require.cache[modelPath] = { id: modelPath, filename: modelPath, loaded: true, exports: FakeRefreshToken };

const { issueTokenPair, continueSession, revokeRefreshToken, revokeOtherSessions, setAuthCookies } =
  require("./tokens");

const DAY = 24 * 60 * 60 * 1000;
const user = { _id: "u1", email: "a@example.com" };
const age = (ms) => rows.forEach((row) => (row.createdAt = new Date(row.createdAt - ms)));

beforeEach(() => {
  rows = [];
});

test("새로 고침을 여러 번 해도 같은 토큰으로 이어진다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  const first = await continueSession(refreshToken);
  const second = await continueSession(refreshToken);
  assert.equal(first.refreshToken, refreshToken);
  assert.equal(second.refreshToken, refreshToken);
  assert.equal(rows.length, 1);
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
  rows[0].rotatedAt = new Date(Date.now() - DAY);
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
  rows[0].rotatedAt = new Date(rows[0].rotatedAt - 60 * 60 * 1000);
  const stolen = await continueSession(refreshToken);
  await continueSession(stolen.refreshToken);
  rows.filter((row) => row.rotatedAt).forEach((row) => (row.rotatedAt = new Date(row.rotatedAt - 60 * 60 * 1000)));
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
  assert.equal(rows.length, 0);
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
  assert.equal(rows.length, 0);
});

test("familyId 가 없는 예전 토큰도 이어지고 로그아웃된다", async () => {
  const { refreshToken } = await issueTokenPair(user);
  rows[0].familyId = null;
  delete rows[0].remember;
  age(2 * DAY);
  const next = await continueSession(refreshToken);
  assert.equal(next.remember, true);
  await revokeRefreshToken(next.refreshToken);
  assert.equal(rows.length, 0);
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
