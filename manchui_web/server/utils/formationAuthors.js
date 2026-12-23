const User = require("../models/User");
const FormationAccount = require("../models/FormationAccount");
const { avatarVersionOf } = require("./avatarFiles");

/** 계정 id → 이름 · 프로필 사진. 만취 계정과 대형 앱 계정을 모두 찾고, 지워진 계정은 없다 */
async function authorMap(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (unique.length === 0) return new Map();
  const [users, accounts] = await Promise.all([
    User.find({ _id: { $in: unique } }).select("username Identification avatarKey").lean(),
    FormationAccount.find({ _id: { $in: unique } }).select("name").lean(),
  ]);
  return new Map([
    ...users.map((u) => [
      String(u._id),
      { name: u.username || u.Identification || "", avatarVersion: avatarVersionOf(u.avatarKey) },
    ]),
    ...accounts.map((a) => [String(a._id), { name: a.name, avatarVersion: null }]),
  ]);
}

module.exports = { authorMap };
