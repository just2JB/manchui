const Asset = require("../models/Asset");
const Choreography = require("../models/Choreography");
const ChoreographyBackup = require("../models/ChoreographyBackup");
const FormationComment = require("../models/FormationComment");
const storage = require("../services/storage");

/** 올리다 만 기록으로 보는 시간. 올리는 주소는 5분만 유효해서 하루면 넉넉하다 */
const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000;
/** failed 가 된 지 이만큼 지나야 치운다 (그 순간 업로드를 확인하던 요청이 끝날 시간) */
const SWEEP_DELAY_MS = 60 * 60 * 1000;
const SWEEP_LIMIT = 50;

/**
 * 파일 정리. DB 에서는 먼저 deleted 로 표시하고,
 * 저장소 삭제는 실패해도 (팀 · 대형 · 계정) 삭제를 막지 않는다.
 * 못 지운 파일은 failed 로 남겨 sweepUnusedAssets 가 다시 지운다.
 */
async function deleteAssets(filter) {
  const assets = await Asset.find({ ...filter, status: { $ne: "deleted" } }).select("objectKey");
  if (assets.length === 0) return 0;
  await Asset.updateMany(
    { _id: { $in: assets.map((a) => a._id) } },
    { $set: { status: "deleted", deletedAt: new Date() } },
  );
  if (storage.isStorageConfigured()) {
    const left = [];
    await Promise.all(
      assets.map((a) =>
        storage.deleteObject(a.objectKey).catch((err) => {
          console.error("Storage delete failed:", a.objectKey, err?.name);
          left.push(a._id);
        }),
      ),
    );
    if (left.length > 0) await Asset.updateMany({ _id: { $in: left } }, { $set: { status: "failed" } });
  }
  return assets.length;
}

/**
 * 쓰이지 않는 파일 치우기 (한 시간마다): 올리다 만 것(pending), 확인에 실패했거나 못 지운 것(failed).
 * 쓰이는 파일은 모두 ready 라 건드리지 않는다. 파일을 지운 기록은 함께 지운다.
 */
async function sweepUnusedAssets(now = Date.now()) {
  if (!storage.isStorageConfigured()) return 0;
  await Asset.updateMany(
    { status: "pending", createdAt: { $lt: new Date(now - STALE_UPLOAD_MS) } },
    { $set: { status: "failed" } },
  );
  const assets = await Asset.find({ status: "failed", updatedAt: { $lt: new Date(now - SWEEP_DELAY_MS) } })
    .select("objectKey")
    .limit(SWEEP_LIMIT)
    .lean();
  let removed = 0;
  for (const asset of assets) {
    try {
      await storage.deleteObject(asset.objectKey);
      await Asset.deleteOne({ _id: asset._id, status: "failed" });
      removed += 1;
    } catch (err) {
      console.error("Storage sweep failed:", asset.objectKey, err?.name);
    }
  }
  return removed;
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
  deleteAssets,
  sweepUnusedAssets,
  deleteTeamAssets,
  deleteChoreographyAudio,
  deleteUserAssets,
  removeChoreography,
  deleteTeamChoreographies,
  deleteUserChoreographies,
};
