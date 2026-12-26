import test from "node:test";
import assert from "node:assert/strict";
import { getGuestResponses, getPollUrl, mergePracticeGridData } from "./pollUtils.js";
import { getTeamInviteUrl } from "../Team/teamUtils.js";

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

test("게스트 정리 목록: 게스트만, 들어온 순서로, 칠한 시간 수와 함께", () => {
  const guests = getGuestResponses({
    responses: [
      answer({ _id: "r1", userId: "a", name: "민수" }),
      answer({
        _id: "g1",
        kind: "guest",
        name: "손님",
        availability: [
          { date: "2026-12-30", hours: [14, 15] },
          { date: "2026-12-31", hours: [20] },
        ],
      }),
      answer({ _id: "g2", kind: "guest", name: "빈 손님", availability: [] }),
    ],
  });
  assert.deepEqual(guests, [
    { _id: "g1", name: "손님", hours: 3 },
    // 칸을 안 칠했어도 이름을 차지하므로 보여 준다
    { _id: "g2", name: "빈 손님", hours: 0 },
  ]);
});

test("응답이 없으면 게스트 목록도 비어 있다", () => {
  assert.deepEqual(getGuestResponses(null), []);
  assert.deepEqual(getGuestResponses({ responses: [] }), []);
  assert.deepEqual(getGuestResponses(poll).map((guest) => guest._id), ["r3"]);
});

test("공유 주소: 팀 초대 값을 뒤에 붙인다", () => {
  globalThis.window = { location: { origin: "https://site" } };
  try {
    assert.equal(getPollUrl("p1", "code"), "https://site/club/poll/p1/code");
    // 초대 값이 없으면 팀원과 게스트만 응답하는 링크
    assert.equal(getPollUrl("p1"), "https://site/club/poll/p1");
    assert.equal(getTeamInviteUrl("t1", "code"), "https://site/club/team/join/t1/code");
    // 팀 번호만으로는 들어올 수 없으므로 초대 링크를 만들지 않는다
    assert.equal(getTeamInviteUrl("t1", ""), "");
  } finally {
    delete globalThis.window;
  }
});
