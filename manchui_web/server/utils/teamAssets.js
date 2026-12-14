const Asset = require("../models/Asset");
const Choreography = require("../models/Choreography");
const ChoreographyBackup = require("../models/ChoreographyBackup");
const FormationComment = require("../models/FormationComment");
const storage = require("../services/storage");

/**
 * 파일 정리. DB 에서는 먼저 deleted 로 표시하고,
 * 저장소 삭제는 실패해도 (팀 · 대형 · 계정) 삭제를 막지 않는다.
 */
async function deleteAssets(filter) {
  const assets = await Asset.find({ ...filter, status: { $ne: "deleted" } }).select("objectKey");
  if (assets.length === 0) return 0;
  await Asset.updateMany(
    { _id: { $in: assets.map((a) => a._id) } },
    { $set: { status: "deleted", deletedAt: new Date() } },
  );
  if (storage.isStorageConfigured()) {
    await Promise.all(
      assets.map((a) =>
        storage.deleteObject(a.objectKey).catch((err) => {
          console.error("Storage delete failed:", a.objectKey, err?.name);
        }),
      ),
    );
  }
  return assets.length;
}

/** 팀을 지울 때 팀 음원 */
const deleteTeamAssets = (teamId) => deleteAssets({ teamId });
/** 대형을 지울 때 그 대형에만 붙은 음원 */
const deleteChoreographyAudio = (choreoId) => deleteAssets({ choreographyId: choreoId });
/** 계정을 지울 때 본인 파일 */
const deleteUserAssets = (userId) => deleteAssets({ scope: "user", uploadedBy: userId });

/** 대형과 딸린 것(백업 · 메모 · 음원) 모두 지우기 */
async function removeChoreography(id) {
  await Choreography.deleteOne({ _id: id });
  await ChoreographyBackup.deleteMany({ choreographyId: id });
  await FormationComment.deleteMany({ choreographyId: id });
  await deleteChoreographyAudio(id);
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

module.exports = {
  deleteTeamAssets,
  deleteChoreographyAudio,
  deleteUserAssets,
  removeChoreography,
  deleteTeamChoreographies,
  deleteUserChoreographies,
};
