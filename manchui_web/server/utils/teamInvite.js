const crypto = require("crypto");
const Team = require("../models/Team");
const { isDbId } = require("./teamLookup");

/**
 * 팀 초대 값. 팀 번호는 연습 일정 공유 주소 등에 그대로 보이므로, 팀에 들어오려면 이 값이 따로 있어야 한다.
 * 링크를 자동으로 알아보는 앱에서 주소 끝이 잘리지 않게 글자와 숫자만 쓴다.
 */
const INVITE_CODE_RE = /^[a-f0-9]{20}$/;

const newInviteCode = () => crypto.randomBytes(10).toString("hex");

/** 요청으로 받은 초대 값. 모양이 다르면(객체 · 배열 · 예전 링크처럼 없는 것) 빈 글자 */
function readInviteCode(value) {
  return typeof value === "string" && INVITE_CODE_RE.test(value) ? value : "";
}

/** 이 팀의 지금 초대 값. 아직 없는 팀은 처음 물을 때 만든다 */
async function inviteCodeOf(teamId) {
  const read = async () =>
    (await Team.findById(teamId).select("+inviteCode").lean())?.inviteCode ?? "";
  const code = await read();
  if (code) return code;
  // 둘이 함께 처음 물어도 먼저 저장된 값 하나만 남는다
  await Team.updateOne({ _id: teamId, inviteCode: null }, { $set: { inviteCode: newInviteCode() } });
  return read();
}

/** 새 초대 값으로 바꾼다. 지금까지 보낸 링크로는 들어올 수 없게 된다 */
async function renewInviteCode(teamId) {
  const code = newInviteCode();
  await Team.updateOne({ _id: teamId }, { $set: { inviteCode: code } });
  return code;
}

/** 지금 쓸 수 있는 초대 값인지 */
async function isInviteValid(teamId, value) {
  const code = readInviteCode(value);
  if (!code || !isDbId(teamId)) return false;
  return Boolean(await Team.exists({ _id: teamId, inviteCode: code }));
}

/**
 * 초대 값으로 팀에 들어간다 → 들어갔는지 (값이 다르거나 이미 팀원이면 false).
 * 확인과 저장을 한 번에 한다: 그사이 곡장이 값을 바꾸면 들어가지 못하고, 두 번 눌러도 한 번만 들어간다.
 * members 에는 문자열과 ObjectId 가 섞여 있다
 */
async function joinWithInvite(teamId, value, userId) {
  const code = readInviteCode(value);
  if (!code) return false;
  const { modifiedCount } = await Team.updateOne(
    { _id: teamId, inviteCode: code, members: { $nin: [String(userId), userId] } },
    { $push: { members: userId } },
  );
  return modifiedCount > 0;
}

module.exports = {
  newInviteCode,
  readInviteCode,
  inviteCodeOf,
  renewInviteCode,
  isInviteValid,
  joinWithInvite,
};
