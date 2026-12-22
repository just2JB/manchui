const mongoose = require("mongoose");
const Team = require("../models/Team");

/** 주소 · 본문으로 받은 값이 DB id 모양인지. 아닌 값으로 조회하면 CastError 로 500 이 된다 */
function isDbId(value) {
  // 배열 · 객체는 String() 으로 id 처럼 보여도 findById 에서 CastError 가 난다
  if (typeof value !== "string" && !(value instanceof mongoose.Types.ObjectId)) return false;
  return /^[a-f0-9]{24}$/i.test(String(value));
}

/** 팀 한 개. 깨진 주소도 '없는 팀'(null)으로 본다 */
async function findTeam(teamId) {
  return isDbId(teamId) ? Team.findById(teamId) : null;
}

/**
 * 이 사람이 속한 팀 (먼저 만든 팀부터). select · lean 은 부르는 쪽에서 붙인다.
 * members 에는 문자열과 ObjectId 가 섞여 있어 둘 다 찾는다.
 */
function teamsOf(userId) {
  const id = String(userId ?? "");
  const keys = isDbId(id) ? [id, new mongoose.Types.ObjectId(id)] : [id];
  return Team.find({ members: { $in: keys } }).sort({ _id: 1 });
}

module.exports = { isDbId, findTeam, teamsOf };
