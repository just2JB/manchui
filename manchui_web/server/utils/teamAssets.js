const Asset = require("../models/Asset");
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
/** 계정을 지울 때 본인 파일 */
const deleteUserAssets = (userId) => deleteAssets({ scope: "user", uploadedBy: userId });

module.exports = { deleteAssets, sweepUnusedAssets, deleteTeamAssets, deleteUserAssets };
