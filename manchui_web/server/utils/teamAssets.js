const Asset = require("../models/Asset");
const storage = require("../services/storage");

/**
 * 팀을 지울 때 팀 음원도 정리한다.
 * DB 에서는 먼저 deleted 로 표시하고, 저장소 삭제는 실패해도 팀 삭제를 막지 않는다.
 */
async function deleteTeamAssets(teamId) {
  const assets = await Asset.find({ teamId, status: { $ne: "deleted" } }).select("objectKey");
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

module.exports = { deleteTeamAssets };
