const test = require("node:test");
const assert = require("node:assert/strict");
const Team = require("../models/Team");
const { newInviteCode, readInviteCode, joinWithInvite, isInviteValid } = require("./teamInvite");

const TEAM_ID = "a".repeat(24);

test("초대 값은 만들 때마다 다르고, 주소 끝에서 잘리지 않게 글자와 숫자만 쓴다", () => {
  const codes = new Set(Array.from({ length: 50 }, newInviteCode));
  assert.equal(codes.size, 50);
  for (const code of codes) assert.match(code, /^[a-z0-9]{20}$/);
});

test("모양이 다른 초대 값은 없는 것으로 본다", () => {
  const code = newInviteCode();
  assert.equal(readInviteCode(code), code);
  // 예전 링크(값 없음), 조회 조건으로 바뀔 수 있는 객체, 팀 번호를 그대로 넣은 것
  for (const bad of [undefined, null, "", { $ne: null }, [code], ` ${code}`, code.toUpperCase() + "g", TEAM_ID]) {
    assert.equal(readInviteCode(bad), "");
  }
});

test("모양이 다르면 DB 에 묻지 않고 거절한다", async (t) => {
  const update = t.mock.method(Team, "updateOne", async () => ({ modifiedCount: 1 }));
  const exists = t.mock.method(Team, "exists", async () => ({ _id: TEAM_ID }));
  assert.equal(await joinWithInvite(TEAM_ID, { $ne: null }, "u1"), false);
  assert.equal(await isInviteValid(TEAM_ID, undefined), false);
  assert.equal(await isInviteValid("깨진 주소", newInviteCode()), false);
  assert.equal(update.mock.callCount() + exists.mock.callCount(), 0);
});

test("들어갈 때 초대 값 확인과 저장을 한 번에 한다", async (t) => {
  const update = t.mock.method(Team, "updateOne", async () => ({ modifiedCount: 1 }));
  const code = newInviteCode();
  assert.equal(await joinWithInvite(TEAM_ID, code, "u1"), true);
  const [filter, change] = update.mock.calls[0].arguments;
  assert.equal(filter.inviteCode, code);
  assert.deepEqual(filter.members, { $nin: ["u1", "u1"] });
  assert.deepEqual(change, { $push: { members: "u1" } });
});

test("팀을 조회하거나 새로 만들어도 초대 값은 섞여 나오지 않는다", () => {
  assert.equal(Team.schema.path("inviteCode").options.select, false);
  assert.equal("inviteCode" in new Team({ name: "봄 공연" }).toObject(), false);
});
