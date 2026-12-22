const test = require("node:test");
const assert = require("node:assert/strict");
const Asset = require("../models/Asset");
const storage = require("../services/storage");
const { deleteAssets, sweepUnusedAssets } = require("./teamAssets");

const HOUR = 60 * 60 * 1000;

/** find(...).select(...).limit(...).lean() 흉내 */
const queryOf = (rows) => {
  const query = {
    select: () => query,
    limit: () => query,
    lean: () => query,
    then: (resolve, reject) => Promise.resolve(rows).then(resolve, reject),
  };
  return query;
};

function mockAssets(t, { rows, failKeys = [] }) {
  t.mock.method(console, "error", () => {});
  t.mock.method(storage, "isStorageConfigured", () => true);
  t.mock.method(storage, "deleteObject", async (key) => {
    if (failKeys.includes(key)) throw new Error("storage down");
  });
  return {
    find: t.mock.method(Asset, "find", () => queryOf(rows)),
    updateMany: t.mock.method(Asset, "updateMany", async () => ({})),
    deleteOne: t.mock.method(Asset, "deleteOne", async () => ({})),
  };
}

test("정리: 하루 지난 pending 만 failed 로 바꾸고, failed 만 지운다", async (t) => {
  const mocks = mockAssets(t, { rows: [{ _id: "a", objectKey: "k/a" }] });
  const now = Date.UTC(2026, 0, 10);
  assert.equal(await sweepUnusedAssets(now), 1);
  assert.deepEqual(mocks.updateMany.mock.calls[0].arguments, [
    { status: "pending", createdAt: { $lt: new Date(now - 24 * HOUR) } },
    { $set: { status: "failed" } },
  ]);
  assert.deepEqual(mocks.find.mock.calls[0].arguments[0], {
    status: "failed",
    updatedAt: { $lt: new Date(now - HOUR) },
  });
  assert.deepEqual(mocks.deleteOne.mock.calls[0].arguments[0], { _id: "a", status: "failed" });
});

test("정리: 파일을 못 지우면 기록을 남겨 다음에 다시 지운다", async (t) => {
  const mocks = mockAssets(t, {
    rows: [{ _id: "a", objectKey: "k/a" }, { _id: "b", objectKey: "k/b" }],
    failKeys: ["k/a"],
  });
  assert.equal(await sweepUnusedAssets(), 1);
  assert.deepEqual(mocks.deleteOne.mock.calls.map((c) => c.arguments[0]._id), ["b"]);
});

test("삭제: 저장소에서 못 지운 파일만 failed 로 남긴다", async (t) => {
  const mocks = mockAssets(t, {
    rows: [{ _id: "a", objectKey: "k/a" }, { _id: "b", objectKey: "k/b" }],
    failKeys: ["k/b"],
  });
  assert.equal(await deleteAssets({ teamId: "t" }), 2);
  assert.equal(mocks.updateMany.mock.calls.length, 2);
  assert.equal(mocks.updateMany.mock.calls[0].arguments[1].$set.status, "deleted");
  assert.deepEqual(mocks.updateMany.mock.calls[1].arguments, [
    { _id: { $in: ["b"] } },
    { $set: { status: "failed" } },
  ]);
});
