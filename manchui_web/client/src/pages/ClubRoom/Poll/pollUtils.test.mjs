import test from "node:test";
import assert from "node:assert/strict";
import { mergePracticeGridData } from "./pollUtils.js";

const answer = (over) => ({
  kind: "user",
  userId: null,
  availability: [{ date: "2026-12-30", hours: [14] }],
  ...over,
});
const poll = {
  dates: ["2026-12-30"],
  startHour: 10,
  endHour: 24,
  responses: [
    answer({ _id: "r1", userId: "a", name: "민수" }),
    answer({ _id: "r2", userId: "left", name: "나간 사람" }),
    answer({ _id: "r3", kind: "guest", name: "손님" }),
  ],
};

test("연습 추가 표: 팀을 나간 사람의 응답은 빼고 게스트는 남긴다", () => {
  for (const polls of [[poll], [poll, poll]]) {
    const grid = mergePracticeGridData(polls, ["a", "b"]);
    assert.deepEqual(grid.memberIds, ["a", "guest:r3"]);
    assert.equal(grid.memberSchedules.some((item) => item.userId === "left"), false);
  }
});

test("고른 일정 종합이 없으면 표도 없다", () => {
  assert.equal(mergePracticeGridData([], ["a"]), null);
});
