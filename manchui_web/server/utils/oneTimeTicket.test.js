const test = require("node:test");
const assert = require("node:assert/strict");
const UsedTicket = require("../models/UsedTicket");
const { spendTicket } = require("./oneTimeTicket");

const ticket = { nonce: "abc", exp: 1_800_000_000 };

test("처음 쓰는 표만 받고, 표가 끝나는 시각까지 적어 둔다", async (t) => {
  const seen = new Map();
  t.mock.method(UsedTicket, "create", async ({ _id, expiresAt }) => {
    if (seen.has(_id)) throw Object.assign(new Error("duplicate"), { code: 11000 });
    seen.set(_id, expiresAt);
  });
  assert.equal(await spendTicket(ticket), true);
  assert.equal(await spendTicket(ticket), false);
  assert.equal(await spendTicket({ ...ticket, nonce: "다른 표" }), true);
  assert.equal(seen.get("abc").getTime(), ticket.exp * 1000);
});

test("DB 문제는 '이미 쓴 표'로 보지 않는다", async (t) => {
  t.mock.method(UsedTicket, "create", async () => {
    throw new Error("connection lost");
  });
  await assert.rejects(() => spendTicket(ticket), /connection lost/);
});

test("쓴 표의 기록은 표가 끝나면 지워진다", () => {
  const ttl = UsedTicket.schema.indexes().find(([keys]) => "expiresAt" in keys);
  assert.equal(ttl[1].expireAfterSeconds, 0);
});
