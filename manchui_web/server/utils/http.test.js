const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { HttpError, errorReply, handle, sendError } = require("./http");

/** 답을 적어 두는 res */
function fakeRes(req) {
  const res = { code: 200, body: null, req };
  res.status = (code) => Object.assign(res, { code });
  res.json = (body) => Object.assign(res, { body });
  return res;
}

const INVALID = { message: "입력한 값을 확인해 주세요." };
const CONFLICT = { message: "다른 곳에서 먼저 바뀌었어요. 새로 고친 뒤 다시 시도해 주세요." };
const DUPLICATE = { message: "이미 같은 값으로 저장된 것이 있어요. 새로 고친 뒤 다시 확인해 주세요." };

// DB 없이 진짜 mongoose 오류를 만든다
const Thing = mongoose.model(
  "HttpTestThing",
  new mongoose.Schema({ title: { type: String, required: true, maxlength: 5 }, count: Number, tags: [String] }),
);

async function validationError() {
  try {
    await new Thing({ title: "아주 긴 제목이에요", count: "많이" }).validate();
  } catch (error) {
    return error;
  }
  throw new Error("검증이 통과되면 안 된다");
}

function castError() {
  try {
    Thing.find({ _id: "not-an-id" }).cast(Thing);
  } catch (error) {
    return error;
  }
  throw new Error("형 변환이 통과되면 안 된다");
}

const duplicateKey = () =>
  new mongoose.mongo.MongoServerError({
    message: 'E11000 duplicate key error collection: test.users index: email_1 dup key: { email: "who@example.com" }',
    code: 11000,
    keyPattern: { email: 1 },
    keyValue: { email: "who@example.com" },
  });

/** job 이 던진 오류를 handle 이 어떻게 답하고 기록하는지 */
async function answer(t, error, req) {
  const warn = t.mock.method(console, "warn", () => {});
  const log = t.mock.method(console, "error", () => {});
  const res = fakeRes(req);
  await handle("저장하지 못했어요.", async () => {
    throw error;
  })({}, res);
  const lines = warn.mock.calls.map((call) => call.arguments.join(" "));
  return { code: res.code, body: res.body, warned: lines, logged: log.mock.callCount() };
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

test("검증 · 형 변환 실패는 400, 칸 이름 · 넣은 값은 보내지 않는다", async (t) => {
  for (const error of [await validationError(), castError()]) {
    const { code, body, warned, logged } = await answer(t, error);
    assert.equal(code, 400);
    assert.deepEqual(body, INVALID);
    assert.equal(logged, 0);
    assert.equal(warned.length, 1);
    assert.doesNotMatch(warned[0], /아주 긴|많이|not-an-id/);
    t.mock.restoreAll();
  }
});

test("검증 실패 기록에는 칸 이름과 주소만 남기고 ? 뒤는 남기지 않는다", async (t) => {
  const req = { method: "PUT", originalUrl: "/api/things/1?token=secret" };
  const { warned } = await answer(t, await validationError(), req);
  assert.match(warned[0], /^400 ValidationError PUT \/api\/things\/1: /);
  assert.match(warned[0], /count/);
  assert.match(warned[0], /title/);
  assert.doesNotMatch(warned[0], /secret/);
});

test("동시 저장 충돌 · 그새 지워진 문서 · 중복 키는 409", async (t) => {
  const doc = new Thing({ title: "제목" });
  const conflicts = [
    new mongoose.Error.VersionError(doc, 3, ["tags"]),
    new mongoose.Error.DocumentNotFoundError({ _id: doc._id }, "HttpTestThing", 0, {}),
    duplicateKey(),
  ];
  for (const error of conflicts) {
    const { code, body, warned, logged } = await answer(t, error);
    assert.equal(code, 409);
    assert.deepEqual(body, error.code === 11000 ? DUPLICATE : CONFLICT);
    assert.equal(logged, 0);
    assert.equal(warned.length, 1);
    assert.doesNotMatch(warned[0], /who@example\.com/);
    t.mock.restoreAll();
  }
});

test("errorReply: 서버 쪽 문제는 null (status 가 붙어 있어도 HttpError 가 아니면)", () => {
  assert.equal(errorReply(new Error("boom")), null);
  assert.equal(errorReply(Object.assign(new Error("bad"), { status: 400 })), null);
  assert.equal(errorReply(undefined), null);
  assert.equal(errorReply(null), null);
  assert.deepEqual(errorReply(new HttpError(404, "없어요.")), { status: 404, body: { message: "없어요." } });
});

test("sendError 는 라우트의 fallback 문구를 그대로 쓴다", async (t) => {
  t.mock.method(console, "error", () => {});
  const res = fakeRes();
  sendError(res, new TypeError("x is undefined"), "회차를 불러오지 못했어요.");
  assert.equal(res.code, 500);
  assert.deepEqual(res.body, { message: "회차를 불러오지 못했어요." });
});
