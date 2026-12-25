const test = require("node:test");
const assert = require("node:assert/strict");
const { HttpError, handle } = require("./http");

/** 답을 적어 두는 res */
function fakeRes() {
  const res = { code: 200, body: null };
  res.status = (code) => Object.assign(res, { code });
  res.json = (body) => Object.assign(res, { body });
  return res;
}

test("보여 줄 말이 있는 오류는 그 말과 값을 그대로 보낸다", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const res = fakeRes();
  await handle("저장하지 못했어요.", async () => {
    throw new HttpError(409, "다른 사람이 먼저 수정했어요.", { latestVersion: 3 });
  })({}, res);
  assert.equal(res.code, 409);
  assert.deepEqual(res.body, { message: "다른 사람이 먼저 수정했어요.", latestVersion: 3 });
  assert.equal(log.mock.callCount(), 0);
});

test("모르는 오류는 기록하고, 안쪽 사정은 보내지 않는다", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const res = fakeRes();
  await handle("저장하지 못했어요.", async () => {
    throw new Error("mongodb://user:pw@host");
  })({}, res);
  assert.equal(res.code, 500);
  assert.deepEqual(res.body, { message: "저장하지 못했어요." });
  assert.equal(log.mock.callCount(), 1);
});
