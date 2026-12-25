/** 대형을 완전히 지울 때 딸린 것(백업 · 예전 메모 · 음원)까지 지운다 */
const Choreography = require("../../models/Choreography");
const ChoreographyBackup = require("../../models/ChoreographyBackup");
const FormationComment = require("../../models/FormationComment");
const { deleteAssets } = require("../teamAssets");

async function removeChoreography(id) {
  await Choreography.deleteOne({ _id: id });
  await ChoreographyBackup.deleteMany({ choreographyId: id });
  await FormationComment.deleteMany({ choreographyId: id });
  await deleteAssets({ choreographyId: id });
}

async function removeChoreographiesWhere(filter) {
  const list = await Choreography.find(filter).select("_id").lean();
  for (const doc of list) await removeChoreography(doc._id);
  return list.length;
}

/** 팀을 지울 때 팀 대형 */
const deleteTeamChoreographies = (teamId) => removeChoreographiesWhere({ teamId });
/** 계정을 지울 때 개인 대형 (팀 대형은 팀 것이라 남김) */
const deleteUserChoreographies = (userId) => removeChoreographiesWhere({ ownerId: userId });

module.exports = { removeChoreography, deleteTeamChoreographies, deleteUserChoreographies };
