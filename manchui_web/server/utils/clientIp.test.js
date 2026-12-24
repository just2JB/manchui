const test = require("node:test");
const assert = require("node:assert/strict");
const { clientIp } = require("./clientIp");

const VISITOR = "198.51.100.7";
const FORGED = "203.0.113.77";
const VERCEL = "54.180.0.1";
const SOCKET = "10.0.0.9";
const SECRET = "vercel-and-server-share-this";

const request = (headers) => ({ ip: SOCKET, get: (name) => headers[name] });

/** 사이트로 온 요청 */
const viaSite = (headers) =>
  request({ "x-forwarded-for": `${VISITOR}, ${VERCEL}, 172.70.0.1, 10.0.0.1`, "cf-connecting-ip": VERCEL, ...headers });

/** 서버 주소로 바로 온 요청. 앞에 가짜 주소를 끼워 넣었다 */
const direct = (headers) =>
  request({ "x-forwarded-for": `${FORGED}, ${VISITOR}, 172.70.0.1, 10.0.0.1`, "cf-connecting-ip": VISITOR, ...headers });

test("사이트로 온 요청은 Vercel 이 적은 방문자 주소로 본다", () => {
  assert.equal(clientIp(viaSite({ "x-origin-secret": SECRET }), SECRET), VISITOR);
  assert.equal(clientIp(viaSite({ "x-origin-secret": SECRET }), ` ${SECRET}\n`), VISITOR);
});

test("ORIGIN_SECRET 을 넣기 전에도 사이트로 온 요청은 방문자 주소로 본다", () => {
  assert.equal(clientIp(viaSite(), undefined), VISITOR);
  assert.equal(clientIp(viaSite({ "x-origin-secret": "$ORIGIN_SECRET" }), ""), VISITOR);
});

test("서버로 바로 온 요청은 끼워 넣은 가짜 주소를 믿지 않는다", () => {
  assert.equal(clientIp(direct(), SECRET), VISITOR);
  assert.equal(clientIp(direct({ "x-origin-secret": "x".repeat(SECRET.length) }), SECRET), VISITOR);
});

test("주소 머리말이 없거나 주소가 아니면 연결된 주소로 본다", () => {
  assert.equal(clientIp(request({}), undefined), SOCKET);
  assert.equal(clientIp(request({}), SECRET), SOCKET);
  assert.equal(clientIp(request({ "x-forwarded-for": "unknown" }), undefined), SOCKET);
});
