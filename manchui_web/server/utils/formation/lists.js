/** 대형 목록과, 목록에 보일 사람 이름 */
const Choreography = require("../../models/Choreography");
const FormationAccount = require("../../models/FormationAccount");
const User = require("../../models/User");
const { SUMMARY_PROJECT, serializeSummary } = require("./summary");

/** 만취 계정 · 대형 앱 계정의 _id → 이름 */
async function userNameMap(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (unique.length === 0) return new Map();
  const [users, accounts] = await Promise.all([
    User.find({ _id: { $in: unique } }).select("username Identification").lean(),
    FormationAccount.find({ _id: { $in: unique } }).select("name").lean(),
  ]);
  return new Map([
    ...users.map((u) => [String(u._id), u.username || u.Identification || ""]),
    ...accounts.map((a) => [String(a._id), a.name]),
  ]);
}

/** 휴지통에 없는 대형의 요약, 최근에 고친 순. more(doc): 요약에 더 실을 값 */
async function listSummaries(match, more = () => ({})) {
  const docs = await Choreography.aggregate([
    { $match: { deletedAt: null, ...match } },
    { $sort: { updatedAt: -1 } },
    { $project: SUMMARY_PROJECT },
  ]);
  const names = await userNameMap(docs.map((d) => d.updatedBy ?? d.createdBy));
  return docs.map((d) => ({ ...serializeSummary(d, names), ...more(d) }));
}

module.exports = { userNameMap, listSummaries };
