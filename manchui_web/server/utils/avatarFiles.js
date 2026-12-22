/**
 * 프로필 사진: 브라우저에서 256px 정사각형으로 줄여 올린 WebP(또는 JPEG) 한 장.
 * 파일은 R2 users/{userId}/avatar/{버전}.{확장자}, User.avatarKey 에 경로를 둔다.
 */
const Asset = require("../models/Asset");
const storage = require("../services/storage");

const MAX_AVATAR_BYTES = 200 * 1024; // 256px WebP 는 보통 10~30KB

const AVATAR_TYPES = {
  "image/webp": {
    ext: "webp",
    matches: (b) => b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP",
  },
  "image/jpeg": {
    ext: "jpg",
    matches: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
};

/** 같은 주소를 6시간 동안 쓰게 서명 시각을 6시간 단위로 내림. 주소는 12시간 유효 → 받은 뒤 최소 6시간은 열린다 */
const AVATAR_URL_WINDOW_MS = 6 * 60 * 60 * 1000;
const AVATAR_URL_TTL_SECONDS = 12 * 60 * 60;

/** users/{id}/avatar/{버전}.webp → 버전 */
function avatarVersionOf(avatarKey) {
  const match = /\/avatar\/([0-9a-f-]{36})\.[a-z]+$/i.exec(String(avatarKey || ""));
  return match ? match[1] : null;
}

async function createAvatarUrl(avatarKey) {
  const signingDate = new Date(Math.floor(Date.now() / AVATAR_URL_WINDOW_MS) * AVATAR_URL_WINDOW_MS);
  const ext = String(avatarKey).split(".").pop();
  return storage.createDownloadUrl({
    key: avatarKey,
    contentType: ext === "jpg" ? "image/jpeg" : "image/webp",
    cacheControl: "private, max-age=21600, immutable",
    expiresIn: AVATAR_URL_TTL_SECONDS,
    signingDate,
  });
}

/**
 * 이 회원의 프로필 사진 파일을 지운다. 저장소가 없으면 조용히 넘어감.
 * keep: 남길 경로들. olderThan: 이 시각보다 먼저 만든 것만 (새 사진을 지정할 때 옛 사진만 지우게)
 */
async function deleteUserAvatars(userId, { keep = [], olderThan } = {}) {
  const keepKeys = keep.filter(Boolean);
  const assets = await Asset.find({
    uploadedBy: userId,
    kind: "image",
    scope: "user",
    status: { $ne: "deleted" },
    ...(keepKeys.length ? { objectKey: { $nin: keepKeys } } : {}),
    ...(olderThan ? { createdAt: { $lt: olderThan } } : {}),
  }).select("objectKey");
  if (assets.length === 0) return;
  const left = new Set();
  if (storage.isStorageConfigured()) {
    await Promise.all(
      assets.map((a) =>
        storage.deleteObject(a.objectKey).catch((err) => {
          console.error("Avatar delete failed:", a.objectKey, err?.name);
          left.add(String(a._id));
        }),
      ),
    );
  }
  const removed = assets.filter((a) => !left.has(String(a._id))).map((a) => a._id);
  if (removed.length > 0) {
    await Asset.updateMany({ _id: { $in: removed } }, { $set: { status: "deleted", deletedAt: new Date() } });
  }
  // 저장소에서 못 지운 사진은 failed 로 남겨 한 시간마다 도는 정리(sweepUnusedAssets)가 다시 지운다
  if (left.size > 0) {
    await Asset.updateMany({ _id: { $in: [...left] } }, { $set: { status: "failed" } });
  }
}

module.exports = {
  MAX_AVATAR_BYTES,
  AVATAR_TYPES,
  AVATAR_URL_WINDOW_MS,
  avatarVersionOf,
  createAvatarUrl,
  deleteUserAvatars,
};
