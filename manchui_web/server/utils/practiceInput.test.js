const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isValidDateKey,
  isValidPracticeTime,
  isPastPractice,
  normalizePlace,
  keepTeamMembers,
} = require("./practiceInput");

test("날짜는 실제로 있는 YYYY-MM-DD 만", () => {
  assert.equal(isValidDateKey("2026-02-28"), true);
  assert.equal(isValidDateKey("2026-02-30"), false);
  assert.equal(isValidDateKey("2026. 2. 28."), false);
  assert.equal(isValidDateKey(undefined), false);
  assert.equal(isValidDateKey(["2026-02-28"]), false);
});

test("시간은 끝이 시작보다 늦은 HH:MM–HH:MM, 끝 00:00 은 24시", () => {
  assert.equal(isValidPracticeTime("14:00–16:00"), true);
  assert.equal(isValidPracticeTime("22:00–00:00"), true);
  assert.equal(isValidPracticeTime("00:00–00:00"), true);
  assert.equal(isValidPracticeTime("16:00–14:00"), false);
  assert.equal(isValidPracticeTime("14:00–14:00"), false);
  assert.equal(isValidPracticeTime("14:00-16:00"), false);
  assert.equal(isValidPracticeTime("24:00–25:00"), false);
  assert.equal(isValidPracticeTime(undefined), false);
});

test("장소는 40자까지, 없거나 비어 있으면 미확정", () => {
  assert.equal(normalizePlace(" 동아리방 "), "동아리방");
  assert.equal(normalizePlace("가".repeat(50)).length, 40);
  for (const empty of [undefined, null, "", "  "]) {
    assert.equal(normalizePlace(empty), "미확정");
  }
});

test("지금 팀원만 남긴다 (id 는 문자열로 비교)", () => {
  const objectIdLike = { toString: () => "a" };
  const result = keepTeamMembers(
    {
      members: ["a", "gone"],
      memberByHour: [
        { hour: 14, time: "14:00–15:00", members: ["a", "gone"] },
        { hour: 15, time: "15:00–16:00", members: ["gone"] },
      ],
    },
    [objectIdLike, "b"],
  );
  assert.deepEqual(result, {
    members: ["a"],
    memberByHour: [
      { hour: 14, time: "14:00–15:00", members: ["a"] },
      { hour: 15, time: "15:00–16:00", members: [] },
    ],
  });
});

test("지난 연습: 어제까지. 오늘 연습은 아직 지난 것이 아니다", () => {
  const today = "2026-03-05";
  assert.equal(isPastPractice("2026-03-04", today), true);
  assert.equal(isPastPractice("2026-03-05", today), false);
  assert.equal(isPastPractice("2026-03-06", today), false);
  // 예전 모양 날짜도 같은 날로 본다
  assert.equal(isPastPractice("2026- 3- 4", today), true);
  assert.equal(isPastPractice("2026. 3. 5.", today), false);
  // 읽지 못하는 날짜는 지난 기록으로 보고 지킨다
  assert.equal(isPastPractice(undefined, today), true);
});
