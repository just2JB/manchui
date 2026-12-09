/**
 * 프로필 사진 API (저장소: Cloudflare R2).
 *
 * 올리기: upload-intent(주소 발급) → 브라우저가 R2 에 직접 PUT → :id/complete(검증, 옛 사진 삭제)
 * 보기: GET /:userId/:version → 서명 주소로 넘겨준다(302).
 *   버전은 무작위 UUID 라 회원 정보를 받은 사람만 주소를 안다. 사진을 바꾸면 버전이 바뀐다.
 */
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Asset = require("../models/Asset");
const User = require("../models/User");
const requireAuth = require("../middleware/requireAuth");
const storage = require("../services/storage");
const {
  MAX_AVATAR_BYTES,
  AVATAR_TYPES,
  avatarVersionOf,
  createAvatarUrl,
  deleteUserAvatars,
} = require("../utils/avatarFiles");

const router = express.Router();

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
const MAX_PENDING_PER_USER = 5;

const isId = (id) => mongoose.isValidObjectId(id);

function storageUnavailable(res) {
  return res.status(503).json({
    message: "사진 저장소가 아직 준비되지 않았어요. 임원진에게 알려 주세요.",
  });
}

/* ───────── 1) 올릴 주소 발급 ───────── */
router.post("/upload-intent", requireAuth, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);

    const mimeType = String(req.body?.mimeType ?? "");
    const size = Number(req.body?.size);
    const type = AVATAR_TYPES[mimeType];
    if (!type) {
      return res.status(400).json({ message: "사진 형식을 확인해 주세요." });
    }
    if (!Number.isInteger(size) || size <= 0 || size > MAX_AVATAR_BYTES) {
      return res.status(400).json({ message: "사진이 너무 커요. 다른 사진으로 시도해 주세요." });
    }

    const recentPending = await Asset.countDocuments({
      uploadedBy: req.userId,
      status: "pending",
      createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
    });
    if (recentPending >= MAX_PENDING_PER_USER) {
      return res.status(429).json({ message: "잠시 뒤 다시 시도해 주세요." });
    }

    const objectKey = `users/${req.userId}/avatar/${crypto.randomUUID()}.${type.ext}`;
    const asset = await Asset.create({
      kind: "image",
      scope: "user",
      objectKey,
      originalName: `avatar.${type.ext}`,
      mimeType,
      size,
      uploadedBy: req.userId,
      status: "pending",
    });

    const uploadUrl = await storage.createUploadUrl({
      key: objectKey,
      contentType: mimeType,
      contentLength: size,
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    });

    res.status(201).json({
      assetId: String(asset._id),
      uploadUrl,
      headers: { "Content-Type": mimeType },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "사진 올리기를 준비하지 못했어요." });
  }
});

/* ───────── 2) 업로드 완료 확인 → 프로필 사진으로 지정 ───────── */
router.post("/:id/complete", requireAuth, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);
    if (!isId(req.params.id)) return res.status(404).json({ message: "사진을 찾을 수 없습니다." });

    const asset = await Asset.findById(req.params.id);
    if (!asset || asset.kind !== "image" || asset.scope !== "user" || asset.status === "deleted") {
      return res.status(404).json({ message: "사진을 찾을 수 없습니다." });
    }
    if (String(asset.uploadedBy) !== String(req.userId)) {
      return res.status(403).json({ message: "본인 사진만 지정할 수 있습니다." });
    }
    if (asset.status === "failed") {
      return res.status(400).json({ message: "확인에 실패한 사진이에요. 다시 올려 주세요." });
    }

    if (asset.status === "pending") {
      const fail = async (message) => {
        asset.status = "failed";
        await asset.save();
        await storage.deleteObject(asset.objectKey).catch(() => {});
        return res.status(400).json({ message });
      };
      const head = await storage.headObject(asset.objectKey);
      if (!head) return res.status(400).json({ message: "업로드가 아직 끝나지 않았어요." });
      if (Number(head.ContentLength) !== asset.size || head.ContentLength > MAX_AVATAR_BYTES) {
        return fail("올린 사진 크기가 맞지 않아요. 다시 올려 주세요.");
      }
      const firstBytes = await storage.readObjectHead(asset.objectKey, 16);
      if (!AVATAR_TYPES[asset.mimeType]?.matches(firstBytes)) {
        return fail("사진 파일이 아니에요.");
      }
      asset.status = "ready";
      await asset.save();
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: { avatarKey: asset.objectKey } },
      { new: true },
    );
    if (!user) return res.status(404).json({ message: "계정을 찾을 수 없습니다." });

    // 옛 사진은 바로 지운다 (쌓이지 않게).
    // 같은 사람이 동시에 두 장을 올려도 꼬이지 않게: 이번 사진보다 먼저 올린 것만, 지금 지정된 사진은 빼고
    const current = await User.findById(req.userId).select("avatarKey").lean();
    await deleteUserAvatars(req.userId, {
      keep: [asset.objectKey, current?.avatarKey],
      olderThan: asset.createdAt,
    });

    res.json({ avatarVersion: avatarVersionOf(user.avatarKey) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "사진을 확인하지 못했어요." });
  }
});

/* ───────── 사진 지우기 ───────── */
router.delete("/", requireAuth, async (req, res) => {
  try {
    await User.updateOne({ _id: req.userId }, { $set: { avatarKey: null } });
    await deleteUserAvatars(req.userId);
    res.json({ avatarVersion: null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "사진을 지우지 못했어요." });
  }
});

/* ───────── 보기 (img src) ───────── */
router.get("/:userId/:version", async (req, res) => {
  try {
    const { userId, version } = req.params;
    if (!isId(userId) || !/^[0-9a-f-]{36}$/i.test(version) || !storage.isStorageConfigured()) {
      return res.status(404).end();
    }
    const user = await User.findById(userId).select("avatarKey").lean();
    if (!user?.avatarKey || avatarVersionOf(user.avatarKey) !== version) {
      return res.status(404).end();
    }
    const url = await createAvatarUrl(user.avatarKey);
    // 버전이 같으면 사진도 같다 → 넘겨주는 응답도 잠시 저장해 둬도 된다 (서명 주소가 열려 있는 동안만)
    res.set("Cache-Control", "private, max-age=21600");
    res.redirect(302, url);
  } catch (err) {
    console.error(err);
    res.status(500).end();
  }
});

module.exports = router;
