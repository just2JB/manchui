/** 대형에 붙은 음원: 붙여도 되는지 확인하고, 대형을 복사할 때 함께 복사한다 */
const crypto = require("crypto");
const Asset = require("../../models/Asset");
const storage = require("../../services/storage");
const { isId } = require("./access");

/** 새 음원을 둘 자리. 키는 서버가 만든다 (사용자의 파일 이름을 경로에 쓰지 않는다) */
const newAudioKey = (choreoId, ext) => `choreographies/${choreoId}/audio/${crypto.randomUUID()}.${ext}`;

/**
 * 연결할 음원: 이 대형에 붙은 음원, 또는 (팀 대형이면) 예전 팀 음원 중 업로드가 끝난 것만. 아니면 null (연결 해제).
 * 나중에 음원이 지워져도 저장이 막히지 않도록 오류 대신 null 로 둔다.
 */
async function resolveAudioAssetId(raw, choreo) {
  if (!raw || !isId(raw)) return null;
  const owners = [{ choreographyId: choreo._id }];
  if (choreo.teamId) owners.push({ scope: "team", teamId: choreo.teamId });
  const asset = await Asset.findOne({ _id: String(raw), kind: "audio", status: "ready", $or: owners }).select("_id");
  return asset ? asset._id : null;
}

/** 대형을 복사할 때 함께 복사할 음원. 없으면 null */
async function audioToCopy(choreo) {
  const assetId = await resolveAudioAssetId(choreo.audioAssetId, choreo);
  return assetId && storage.isStorageConfigured() ? Asset.findById(assetId).lean() : null;
}

/** 복사한 대형(target)에도 음원을 따로 한 벌 (저장소에서 파일 복사) → 새 음원의 _id. 안 되면 null */
async function copyAudioFor(asset, target, authorId) {
  const objectKey = newAudioKey(target._id, String(asset.objectKey).split(".").pop());
  try {
    await storage.copyObject(asset.objectKey, objectKey);
  } catch (err) {
    console.error("Audio copy failed:", err?.name);
    return null;
  }
  const copy = await Asset.create({
    kind: "audio",
    scope: "choreography",
    teamId: target.teamId ?? null,
    choreographyId: target._id,
    objectKey,
    originalName: asset.originalName,
    title: asset.title,
    mimeType: asset.mimeType,
    size: asset.size,
    uploadedBy: authorId,
    status: "ready",
  });
  return copy._id;
}

module.exports = { newAudioKey, resolveAudioAssetId, audioToCopy, copyAudioFor };
