import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { clearAccessToken, isAccessTokenExpiring, setAccessToken } from "./tokenStorage.js";

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 0, 1);
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** 15분짜리 토큰. issuedAt: 서버 시계로 만든 시각 */
const tokenFrom = (issuedAt) => {
  const iat = Math.floor(issuedAt / 1000);
  return `${encode({ alg: "HS256" })}.${encode({ userId: "u1", iat, exp: iat + 15 * 60 })}.sign`;
};

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: NOW });
  clearAccessToken();
});

test("토큰이 없으면 만료로 보지 않는다", () => {
  assert.equal(isAccessTokenExpiring(), false);
});

test("받은 지 15분이 다 되면 만료 30초 전부터 알려 준다", () => {
  setAccessToken(tokenFrom(NOW));
  assert.equal(isAccessTokenExpiring(), false);
  mock.timers.setTime(NOW + 14 * MINUTE);
  assert.equal(isAccessTokenExpiring(), false);
  mock.timers.setTime(NOW + 14.5 * MINUTE);
  assert.equal(isAccessTokenExpiring(), true);
});

test("기기 시계가 서버와 달라도 받은 시각부터 센다", () => {
  for (const skew of [-60 * MINUTE, 60 * MINUTE]) {
    mock.timers.setTime(NOW);
    setAccessToken(tokenFrom(NOW + skew));
    assert.equal(isAccessTokenExpiring(), false);
    mock.timers.setTime(NOW + 15 * MINUTE);
    assert.equal(isAccessTokenExpiring(), true);
  }
});

test("읽을 수 없는 토큰은 미리 새로 받지 않는다", () => {
  setAccessToken("not-a-jwt");
  mock.timers.setTime(NOW + 60 * MINUTE);
  assert.equal(isAccessTokenExpiring(), false);
});
