const test = require("node:test");
const assert = require("node:assert/strict");
const { planTeamAfterRemoval } = require("./teamHandover");

const team = (over = {}) => ({ members: ["a", "b", "c"], leaderId: "a", coLeaderIds: [], ...over });

test("곡장이 빠지면 부곡장이 곡장이 된다", () => {
  const plan = planTeamAfterRemoval(team({ coLeaderIds: ["c"] }), ["a"]);
  assert.equal(plan.remove, false);
  assert.equal(plan.leaderId, "c");
  assert.equal(plan.handedTo, "c");
  assert.deepEqual(plan.coLeaderIds, []);
  assert.deepEqual(plan.members, ["b", "c"]);
});

test("부곡장이 없으면 먼저 들어온 팀원이 곡장이 된다", () => {
  const plan = planTeamAfterRemoval(team(), ["a"]);
  assert.equal(plan.leaderId, "b");
  assert.equal(plan.handedTo, "b");
});

test("팀원이 빠지면 곡장은 그대로, 부곡장 자리만 정리", () => {
  const plan = planTeamAfterRemoval(team({ coLeaderIds: ["b"] }), ["b"]);
  assert.equal(plan.leaderId, "a");
  assert.equal(plan.handedTo, null);
  assert.deepEqual(plan.coLeaderIds, []);
  assert.equal(plan.changed, true);
});

test("마지막 한 명이 빠지면 팀을 지운다", () => {
  assert.deepEqual(planTeamAfterRemoval({ members: ["a"], leaderId: "a" }, ["a"]), { remove: true });
});

test("곡장이 이미 팀에 없으면(예전 데이터) 빠지는 사람이 없어도 넘긴다", () => {
  const plan = planTeamAfterRemoval(team({ leaderId: "x" }), []);
  assert.equal(plan.leaderId, "a");
  assert.equal(plan.changed, true);
});

test("ObjectId 처럼 문자열이 아닌 팀원도 같은 사람으로 본다", () => {
  const id = (v) => ({ toString: () => v });
  const plan = planTeamAfterRemoval({ members: [id("a"), id("b")], leaderId: "a" }, ["a"]);
  assert.equal(plan.leaderId, "b");
  assert.equal(plan.members.length, 1);
});

test("바뀐 게 없으면 changed false", () => {
  assert.equal(planTeamAfterRemoval(team(), []).changed, false);
});
