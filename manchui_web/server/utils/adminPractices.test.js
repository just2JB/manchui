const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  readPracticeIds,
  bulkCounts,
  parsePracticePeriod,
  periodFilter,
  isInPeriod,
  countUnsetUpcoming,
} = require("./adminPractices");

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

test("기간: 없으면 예전처럼 전체, 한쪽만 줘도 되고 모양이 틀리면 막는다", () => {
  assert.deepEqual(parsePracticePeriod({}), { period: null, error: "" });
  assert.deepEqual(parsePracticePeriod(undefined), { period: null, error: "" });
  assert.deepEqual(parsePracticePeriod({ from: "", to: "" }), { period: null, error: "" });
  assert.deepEqual(parsePracticePeriod({ from: "2026-12-25" }), { period: { from: "2026-12-25" }, error: "" });
  assert.deepEqual(parsePracticePeriod({ from: "2026-12-01", to: "2026-12-31" }), {
    period: { from: "2026-12-01", to: "2026-12-31" },
    error: "",
  });
  for (const bad of [{ from: "2026-13-01" }, { to: "2026-2-30" }, { from: ["2026-12-01", "2026-12-02"] }, { to: "어제" }]) {
    assert.equal(parsePracticePeriod(bad).period, null);
    assert.ok(parsePracticePeriod(bad).error);
  }
});

test("기간 조건: 글자 비교 범위 + 예전 모양 날짜", () => {
  assert.deepEqual(periodFilter({}), {});
  const filter = periodFilter({ from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(filter.$or[0], { date: { $gte: "2026-12-01", $lte: "2026-12-31" } });
  const legacy = filter.$or[1].date.$not;
  assert.equal(legacy.test("2026-12-05"), true);
  assert.equal(legacy.test("2026- 3- 5"), false);
  assert.deepEqual(periodFilter({ from: "2026-12-25" }).$or[0], { date: { $gte: "2026-12-25" } });
});

test("기간 안인지: 예전 모양 날짜도 날짜로 맞춰 본다", () => {
  const march = { from: "2026-03-01", to: "2026-03-31" };
  assert.equal(isInPeriod("2026-03-05", march), true);
  assert.equal(isInPeriod("2026- 3- 5", march), true);
  // 글자로는 "2026- 3- 5" < "2026-03-01" 이라 쿼리 범위에서 빠지는 모양
  assert.equal("2026- 3- 5" < march.from, true);
  assert.equal(isInPeriod("2026- 4- 1", march), false);
  assert.equal(isInPeriod("2026-02-28", march), false);
  assert.equal(isInPeriod("2026-12-25", { from: "2026-12-25" }), true);
  assert.equal(isInPeriod("2026-12-24", { from: "2026-12-25" }), false);
  assert.equal(isInPeriod("2026-01-01", { to: "2026-01-01" }), true);
  assert.equal(isInPeriod("날짜 아님", march), false);
});

test("메뉴 숫자: 고른 팀의 오늘 이후 연습 가운데 연습실 미정만", () => {
  const practices = [
    { teamId: A, date: "2026-12-25", place: "미확정" },
    { teamId: A, date: "2026-12-30", place: " " },
    { teamId: A, date: "2026-12-30", place: "동방" },
    { teamId: A, date: "2026-12-24", place: "미확정" }, // 지난 연습
    { teamId: B, date: "2026-12-26", place: "미확정" }, // 고르지 않은 팀
    { teamId: A, date: "2026-12-27", place: "미확정", teamDeletedAt: new Date() }, // 지운 팀 기록
    { teamId: A, date: "2026- 3- 5", place: "미확정" }, // 예전 모양, 지난 연습
  ];
  assert.equal(countUnsetUpcoming(practices, { today: "2026-12-25", teamIds: [A] }), 2);
  assert.equal(countUnsetUpcoming(practices, { today: "2026-12-25", teamIds: [] }), 0);
  assert.equal(countUnsetUpcoming([], { today: "2026-12-25", teamIds: [A] }), 0);
});
