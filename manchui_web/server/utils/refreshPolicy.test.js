const { test } = require("node:test");
const assert = require("node:assert/strict");
const { decideRefresh, sessionLifetimeMs, REMEMBER_MS, SESSION_ONLY_MS } = require("./refreshPolicy");

const HOUR = 60 * 60 * 1000;
const now = new Date("2026-12-21T12:00:00Z");
const ago = (ms) => new Date(now - ms);
const record = (extra) => ({
  _id: "r1",
  remember: true,
  createdAt: ago(HOUR),
  expiresAt: new Date(now.getTime() + 24 * HOUR),
  rotatedAt: null,
  ...extra,
});

test("없는 토큰 · 기간이 끝난 토큰은 거절", () => {
  assert.equal(decideRefresh(null, { now }), "deny");
  assert.equal(decideRefresh(record({ expiresAt: now }), { now }), "deny");
});

test("하루가 안 된 토큰은 그대로, 하루가 지나면 새 것으로", () => {
  assert.equal(decideRefresh(record(), { now }), "keep");
  assert.equal(decideRefresh(record({ createdAt: ago(24 * HOUR) }), { now }), "rotate");
});

test("로그인 유지를 안 고르면 한 시간마다 바꾼다", () => {
  assert.equal(decideRefresh(record({ remember: false, createdAt: ago(HOUR / 2) }), { now }), "keep");
  assert.equal(decideRefresh(record({ remember: false }), { now }), "rotate");
});

test("remember 가 없는 예전 토큰은 로그인 유지로 본다", () => {
  assert.equal(decideRefresh(record({ remember: undefined }), { now }), "keep");
});

test("방금 바꾼 토큰이 또 오면(탭 여러 개) 이어 준다", () => {
  const r = record({ rotatedAt: ago(30 * 1000) });
  assert.equal(decideRefresh(r, { now, successorUsed: true }), "reissue");
});

test("바꾼 응답을 못 받은 기기는 나중에 와도 이어 주고, 새 토큰을 쓰고 있었으면 끊는다", () => {
  const r = record({ rotatedAt: ago(3 * HOUR) });
  assert.equal(decideRefresh(r, { now, successorUsed: false }), "reissue");
  assert.equal(decideRefresh(r, { now, successorUsed: true }), "revoke");
});

test("기간: 로그인 유지 30일, 아니면 12시간", () => {
  assert.equal(sessionLifetimeMs(true), REMEMBER_MS);
  assert.equal(sessionLifetimeMs(false), SESSION_ONLY_MS);
});
