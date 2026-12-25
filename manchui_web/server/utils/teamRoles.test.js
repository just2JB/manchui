const test = require("node:test");
const assert = require("node:assert/strict");
const { isTeamLeader } = require("./teamRoles");

const team = { leaderId: "a", coLeaderIds: ["b"], members: ["a", "b", "c"] };

test("곡장 · 부곡장만 팀 일을 관리한다", () => {
  assert.equal(isTeamLeader(team, "a"), true);
  assert.equal(isTeamLeader(team, "b"), true);
  assert.equal(isTeamLeader(team, "c"), false);
  assert.equal(isTeamLeader(team, "stranger"), false);
});

test("로그인하지 않았거나 팀이 없으면 관리할 수 없다", () => {
  assert.equal(isTeamLeader(team, null), false);
  assert.equal(isTeamLeader(team, undefined), false);
  assert.equal(isTeamLeader(null, "a"), false);
});

test("DB 에서 온 ObjectId 도 문자열 id 와 같게 본다", () => {
  const oid = (value) => ({ toString: () => value });
  assert.equal(isTeamLeader({ leaderId: oid("a"), coLeaderIds: [oid("b")] }, "b"), true);
  assert.equal(isTeamLeader({ leaderId: "a", coLeaderIds: [] }, oid("a")), true);
});
