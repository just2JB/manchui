const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readPracticeIds, bulkCounts } = require("./adminPractices");

const A = "64b7f0c2a1b2c3d4e5f60718";
const B = "64b7f0c2a1b2c3d4e5f60719";

test("일괄 저장 id: 모양이 틀린 것은 빼고 같은 id 는 한 번", () => {
  assert.deepEqual(readPracticeIds({ practiceIds: [A, "nope", B, A, 12, null] }), [A, B]);
  assert.deepEqual(readPracticeIds({ practiceIds: "A" }), []);
  assert.deepEqual(readPracticeIds(undefined), []);
});

test("updateMany 결과에서 찾은 수와 바뀐 수", () => {
  assert.deepEqual(bulkCounts({ acknowledged: true, matchedCount: 3, modifiedCount: 2 }), {
    matchedCount: 3,
    updatedCount: 2,
  });
  // 예전 드라이버 이름
  assert.deepEqual(bulkCounts({ n: 2, nModified: 1 }), { matchedCount: 2, updatedCount: 1 });
  assert.deepEqual(bulkCounts(null), { matchedCount: 0, updatedCount: 0 });
});
