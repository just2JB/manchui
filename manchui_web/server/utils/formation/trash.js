/** 휴지통: 지운 대형을 보관 기간 동안 두었다가 완전히 지운다 */
const Choreography = require("../../models/Choreography");
const FormationAccount = require("../../models/FormationAccount");
const User = require("../../models/User");
const { removeChoreography } = require("./remove");

const TRASH_DAYS = [7, 14, 30];
const DAY_MS = 24 * 60 * 60 * 1000;
/** 한 번에 완전히 지우는 수 */
const PURGE_LIMIT = 200;

const cleanTrashDays = (v) => (TRASH_DAYS.includes(Number(v)) ? Number(v) : 30);

/** 만취 계정 · 대형 앱 계정의 보관 기간 */
async function personalTrashDays(id) {
  const settings = "formationTrashDays";
  const owner = (await User.findById(id).select(settings).lean()) || (await FormationAccount.findById(id).select(settings).lean());
  return cleanTrashDays(owner?.formationTrashDays);
}

/** 바로 지우지 않고 휴지통으로. 보관 기간은 팀 대형이면 팀 설정, 개인 대형이면 주인 설정 */
async function moveToTrash(choreo, team, authorId) {
  const days = team ? cleanTrashDays(team.formationTrashDays) : await personalTrashDays(choreo.ownerId);
  const now = new Date();
  choreo.set({ deletedAt: now, deletedBy: authorId, purgeAt: new Date(now.getTime() + days * DAY_MS) });
  await choreo.save();
}

/** 이미 휴지통에 있는 대형에도 새 보관 기간을 적용한다. 지운 때는 대형마다 달라서 집계 파이프라인으로 고친다 */
const applyTrashDays = (match, days) =>
  Choreography.updateMany(
    { ...match, deletedAt: { $ne: null } },
    [{ $set: { purgeAt: { $add: ["$deletedAt", days * DAY_MS] } } }],
    // mongoose 9 는 밝혀야 받는다
    { updatePipeline: true },
  );

/** 보관 기간이 지난 대형 완전 삭제 (휴지통을 열 때 · 한 시간마다) */
async function purgeExpired() {
  const expired = await Choreography.find({ deletedAt: { $ne: null }, purgeAt: { $lte: new Date() } })
    .select("_id")
    .limit(PURGE_LIMIT)
    .lean();
  for (const doc of expired) await removeChoreography(doc._id);
}

module.exports = { TRASH_DAYS, cleanTrashDays, personalTrashDays, moveToTrash, applyTrashDays, purgeExpired };
