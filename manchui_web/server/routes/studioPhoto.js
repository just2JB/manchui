/**
 * 연습실 사진 API (저장소: Cloudflare R2). 올리기 · 지우기는 임원진만 (routes/studio.js 에서 확인한 뒤 붙인다).
 *
 * 올리기: upload-intent(주소 발급) → 브라우저가 R2 에 직접 PUT → complete(검증, 옛 사진 삭제)
 * 주소에 /rooms/:roomKey 가 있으면 방 사진, 없으면 지점 사진이다.
 * 보기: 서명 주소로 넘겨준다(302). 버전이 무작위 UUID 라 목록을 받은 사람만 주소를 안다.
 */
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Asset = require("../models/Asset");
const Studio = require("../models/Studio");
const storage = require("../services/storage");
const { STUDIO_ADMIN_FIELDS, roomsOf } = require("../utils/studioRooms");
const { deleteAssets } = require("../utils/teamAssets");
const { MAX_PHOTO_BYTES, PHOTO_TYPES, createPhotoUrl, photoVersionOf } = require("../utils/studioPhoto");

const router = express.Router();
const UPLOAD_URL_TTL_SECONDS = 5 * 60;
/** 지점 사진과 방 사진이 같이 쓰는 주소 앞부분 */
const TARGET = "/:id{/rooms/:roomKey}/photo";
const isId = (id) => mongoose.isValidObjectId(id);

const storageUnavailable = (res) => res.status(503).json({ message: "사진 저장소가 아직 준비되지 않았어요." });

function fail(res, error, message) {
  console.error("studio photo:", error?.name, error?.message);
  res.status(500).json({ message });
}

/** 지점(또는 그 방)의 사진 경로를 바꾼다 → 바꿨는지 */
async function setPhotoKey({ id, roomKey }, photoKey) {
  if (!roomKey) return Boolean(await Studio.findByIdAndUpdate(id, { $set: { photoKey } }));
  const studio = await Studio.findById(id).select(STUDIO_ADMIN_FIELDS);
  const rooms = studio ? roomsOf(studio) : [];
  if (!rooms.some(({ key }) => key === roomKey)) return false;
  studio.rooms = rooms.map((room) => (room.key === roomKey ? { ...room, photoKey } : room));
  await studio.save();
  return true;
}

/** 지금 쓰는 사진 경로. 지점이나 방이 없으면 undefined */
async function currentPhotoKey({ id, roomKey }) {
  const studio = await Studio.findById(id).select("photoKey rooms").lean();
  const target = studio && roomKey ? roomsOf(studio).find(({ key }) => key === roomKey) : studio;
  return target ? (target.photoKey ?? null) : undefined;
}

/** 보기 (img src). <img> 는 로그인 토큰을 보낼 수 없어 주소의 버전으로 확인한다 */
async function viewPhoto(req, res) {
  try {
    const { studioId, version } = req.params;
    if (!isId(studioId) || !storage.isStorageConfigured()) return res.status(404).end();
    const studio = await Studio.findById(studioId).select("photoKey rooms.photoKey").lean();
    const photoKey = [studio?.photoKey, ...(studio?.rooms ?? []).map((room) => room.photoKey)].find(
      (key) => key && photoVersionOf(key) === version,
    );
    if (!photoKey) return res.status(404).end();
    const url = await createPhotoUrl(photoKey);
    res.set("Cache-Control", "private, max-age=21600");
    res.redirect(302, url);
  } catch (error) {
    console.error("studio photo:", error?.name, error?.message);
    res.status(500).end();
  }
}

router.param("id", (req, res, next, id) =>
  isId(id) ? next() : res.status(404).json({ message: "연습실을 찾을 수 없습니다." }),
);

router.post(`${TARGET}/upload-intent`, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);
    const mimeType = String(req.body?.mimeType ?? "");
    const size = Number(req.body?.size);
    const type = Object.hasOwn(PHOTO_TYPES, mimeType) ? PHOTO_TYPES[mimeType] : null;
    if (!type) return res.status(400).json({ message: "사진 형식을 확인해 주세요." });
    if (!Number.isInteger(size) || size <= 0 || size > MAX_PHOTO_BYTES) {
      return res.status(400).json({ message: "사진이 너무 커요. 다른 사진으로 시도해 주세요." });
    }
    if ((await currentPhotoKey(req.params)) === undefined) return res.status(404).json({ message: "연습실을 찾을 수 없습니다." });

    const objectKey = `studios/${req.params.id}/photo/${crypto.randomUUID()}.${type.ext}`;
    const asset = await Asset.create({
      kind: "image",
      scope: "studio",
      studioId: req.params.id,
      roomKey: req.params.roomKey ?? null,
      objectKey,
      originalName: `studio.${type.ext}`,
      mimeType,
      size,
      uploadedBy: req.adminUserId,
      status: "pending",
    });
    const uploadUrl = await storage.createUploadUrl({
      key: objectKey,
      contentType: mimeType,
      contentLength: size,
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    });
    res.status(201).json({ assetId: String(asset._id), uploadUrl, headers: { "Content-Type": mimeType } });
  } catch (error) {
    fail(res, error, "사진 올리기를 준비하지 못했어요.");
  }
});

router.post(`${TARGET}/:assetId/complete`, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);
    const asset = isId(req.params.assetId) ? await Asset.findById(req.params.assetId) : null;
    const roomKey = req.params.roomKey ?? null;
    const mine = asset?.scope === "studio" && String(asset.studioId) === req.params.id && (asset.roomKey ?? null) === roomKey;
    if (!mine || asset.status !== "pending") {
      return res.status(404).json({ message: "사진을 찾을 수 없습니다. 다시 올려 주세요." });
    }
    const head = await storage.headObject(asset.objectKey);
    if (!head) return res.status(400).json({ message: "업로드가 아직 끝나지 않았어요." });
    const firstBytes = await storage.readObjectHead(asset.objectKey, 16);
    if (Number(head.ContentLength) !== asset.size || !PHOTO_TYPES[asset.mimeType]?.matches(firstBytes)) {
      await deleteAssets({ _id: asset._id });
      return res.status(400).json({ message: "사진 파일을 확인하지 못했어요. 다시 올려 주세요." });
    }
    asset.status = "ready";
    await asset.save();

    if (!(await setPhotoKey(req.params, asset.objectKey))) {
      // 올리는 사이 연습실이 지워졌다
      await deleteAssets({ _id: asset._id });
      return res.status(404).json({ message: "연습실을 찾을 수 없습니다." });
    }
    // 두 사람이 같이 올려도 꼬이지 않게: 이번 사진보다 먼저 올린 것만, 지금 쓰는 사진은 빼고 지운다
    const current = await currentPhotoKey(req.params);
    await deleteAssets({
      scope: "studio",
      studioId: asset.studioId,
      roomKey, // 다른 방과 지점의 사진은 건드리지 않는다
      objectKey: { $nin: [asset.objectKey, current].filter(Boolean) },
      createdAt: { $lt: asset.createdAt },
    });
    res.json({ photoVersion: photoVersionOf(asset.objectKey) });
  } catch (error) {
    fail(res, error, "사진을 확인하지 못했어요.");
  }
});

router.delete(TARGET, async (req, res) => {
  try {
    if (!(await setPhotoKey(req.params, null))) return res.status(404).json({ message: "연습실을 찾을 수 없습니다." });
    await deleteAssets({ scope: "studio", studioId: req.params.id, roomKey: req.params.roomKey ?? null });
    res.json({ photoVersion: null });
  } catch (error) {
    fail(res, error, "사진을 지우지 못했어요.");
  }
});

module.exports = { router, viewPhoto };
