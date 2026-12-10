/**
 * 팀 음원 파일 API (저장소: Cloudflare R2).
 *
 * 올리기: upload-intents(주소 발급) → 브라우저가 R2 에 직접 PUT → complete(검증)
 * 듣기: :id/url 로 1시간짜리 서명 주소를 받아 <audio> 에 넣는다.
 */
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Asset = require("../models/Asset");
const Team = require("../models/Team");
const requireAuth = require("../middleware/requireAuth");
const requireExecutive = require("../middleware/requireExecutive");
const { isTeamLeader } = require("../utils/teamRoles");
const path = require("path");
const storage = require("../services/storage");
const {
  MAX_AUDIO_BYTES,
  MAX_TEAM_AUDIO_FILES,
  SUPPORTED_AUDIO_EXTENSIONS,
  resolveAudioType,
  matchesAudioSignature,
  extensionOf,
  cleanFileName,
} = require("../utils/audioFiles");

const router = express.Router();

/** 다운로드 주소는 바로 쓰므로 짧게 */
const DOWNLOAD_URL_TTL_SECONDS = 300;

/** 내려받을 파일 이름: 음원 제목(파일 이름에 못 쓰는 글자는 _) + 원래 확장자 */
function downloadFileName(asset) {
  const original = String(asset.originalName || "audio");
  const ext = path.extname(original);
  const title = String(asset.title || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 100);
  if (!title) return original;
  return ext && !title.toLowerCase().endsWith(ext.toLowerCase()) ? `${title}${ext}` : title;
}

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
const PLAY_URL_TTL_SECONDS = 60 * 60; // 재생 중 앞뒤로 이동해도 끊기지 않게 넉넉히
const MAX_PENDING_PER_USER = 5;

const isId = (id) => mongoose.isValidObjectId(id);

function isTeamMember(team, userId) {
  if (!team || !userId) return false;
  return (team.members || []).some((member) => String(member) === String(userId));
}

function serializeAsset(asset) {
  return {
    _id: String(asset._id),
    teamId: String(asset.teamId),
    title: asset.title || "",
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    size: asset.size,
    uploadedBy: asset.uploadedBy ? String(asset.uploadedBy) : null,
    createdAt: asset.createdAt,
  };
}

function storageUnavailable(res) {
  return res.status(503).json({
    message: "음원 저장소가 아직 준비되지 않았어요. 임원진에게 알려 주세요.",
  });
}

/** 팀원인지 확인하고 팀을 돌려준다. 실패하면 응답을 보내고 null. */
async function loadTeamForMember(req, res, teamId) {
  if (!isId(teamId)) {
    res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    return null;
  }
  const team = await Team.findById(teamId).select("members leaderId coLeaderIds");
  if (!team) {
    res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    return null;
  }
  if (!isTeamMember(team, req.userId)) {
    res.status(403).json({ message: "팀원만 이용할 수 있습니다." });
    return null;
  }
  return team;
}

/* ───────── 임원진: 저장소 연결 확인 ───────── */
router.get("/status", requireExecutive, async (req, res) => {
  if (!storage.isStorageConfigured()) {
    return res.json({ configured: false, reachable: false });
  }
  try {
    await storage.checkBucket();
    res.json({ configured: true, reachable: true, bucket: storage.getBucket() });
  } catch (err) {
    console.error("Storage check failed:", err?.name, err?.message);
    res.json({ configured: true, reachable: false, error: err?.name || "Error" });
  }
});

/* ───────── 팀 음원 목록 ───────── */
router.get("/team/:teamId", requireAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    const assets = await Asset.find({ teamId: team._id, kind: "audio", status: "ready" })
      .sort({ createdAt: -1 })
      .lean();
    // 지우기: 올린 사람 또는 곡장·부곡장
    const leader = isTeamLeader(team, req.userId);
    res.json({
      assets: assets.map((a) => ({
        ...serializeAsset(a),
        canDelete: leader || String(a.uploadedBy) === String(req.userId),
      })),
      limits: {
        maxBytes: MAX_AUDIO_BYTES,
        maxFiles: MAX_TEAM_AUDIO_FILES,
        extensions: SUPPORTED_AUDIO_EXTENSIONS,
      },
      storageReady: storage.isStorageConfigured(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "음원 목록을 불러오지 못했어요." });
  }
});

/* ───────── 1) 올릴 주소 발급 ───────── */
router.post("/upload-intents", requireAuth, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);

    const { teamId } = req.body || {};
    const fileName = cleanFileName(req.body?.fileName);
    const size = Number(req.body?.size);
    const title = String(req.body?.title ?? "").trim().slice(0, 100);

    const team = await loadTeamForMember(req, res, teamId);
    if (!team) return;

    const type = resolveAudioType(fileName);
    if (!fileName || !type) {
      return res.status(400).json({
        message: `지원하는 음원 형식: ${SUPPORTED_AUDIO_EXTENSIONS.join(", ")}`,
      });
    }
    if (!Number.isInteger(size) || size <= 0 || size > MAX_AUDIO_BYTES) {
      return res.status(400).json({
        message: `음원은 ${Math.round(MAX_AUDIO_BYTES / 1024 / 1024)}MB 이하만 올릴 수 있어요.`,
      });
    }

    const readyCount = await Asset.countDocuments({ teamId: team._id, status: "ready" });
    if (readyCount >= MAX_TEAM_AUDIO_FILES) {
      return res.status(400).json({
        message: `팀 음원은 ${MAX_TEAM_AUDIO_FILES}개까지 올릴 수 있어요. 안 쓰는 음원을 지워 주세요.`,
      });
    }
    const recentPending = await Asset.countDocuments({
      uploadedBy: req.userId,
      status: "pending",
      createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
    });
    if (recentPending >= MAX_PENDING_PER_USER) {
      return res.status(429).json({ message: "올리는 중인 파일이 너무 많아요. 잠시 뒤 다시 시도해 주세요." });
    }

    // 키는 서버가 만든다 (사용자 파일 이름을 경로에 쓰지 않음)
    const objectKey = `teams/${team._id}/audio/${crypto.randomUUID()}.${type.ext}`;
    const asset = await Asset.create({
      kind: "audio",
      scope: "team",
      teamId: team._id,
      objectKey,
      originalName: fileName,
      title: title || fileName.replace(/\.[^.]+$/, ""),
      mimeType: type.mimeType,
      size,
      uploadedBy: req.userId,
      status: "pending",
    });

    const uploadUrl = await storage.createUploadUrl({
      key: objectKey,
      contentType: type.mimeType,
      contentLength: size,
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    });

    res.status(201).json({
      assetId: String(asset._id),
      uploadUrl,
      // 브라우저는 이 헤더 그대로 PUT 해야 서명이 맞는다
      headers: { "Content-Type": type.mimeType },
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "업로드를 준비하지 못했어요." });
  }
});

/* ───────── 2) 업로드 완료 확인 ───────── */
router.post("/:id/complete", requireAuth, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);
    if (!isId(req.params.id)) return res.status(404).json({ message: "파일을 찾을 수 없습니다." });

    const asset = await Asset.findById(req.params.id);
    if (!asset || asset.status === "deleted") {
      return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    }
    if (String(asset.uploadedBy) !== String(req.userId)) {
      return res.status(403).json({ message: "본인이 올린 파일만 확인할 수 있습니다." });
    }
    if (asset.status === "ready") return res.json({ asset: serializeAsset(asset) });
    if (asset.status === "failed") {
      return res.status(400).json({ message: "확인에 실패한 파일이에요. 다시 올려 주세요." });
    }

    const team = await loadTeamForMember(req, res, asset.teamId);
    if (!team) return;

    const fail = async (message) => {
      asset.status = "failed";
      await asset.save();
      await storage.deleteObject(asset.objectKey).catch(() => {});
      return res.status(400).json({ message });
    };

    const head = await storage.headObject(asset.objectKey);
    if (!head) {
      return res.status(400).json({ message: "업로드가 아직 끝나지 않았어요." });
    }
    if (Number(head.ContentLength) !== asset.size || head.ContentLength > MAX_AUDIO_BYTES) {
      return fail("올린 파일 크기가 맞지 않아요. 다시 올려 주세요.");
    }
    const firstBytes = await storage.readObjectHead(asset.objectKey, 64);
    if (!matchesAudioSignature(extensionOf(asset.objectKey), firstBytes)) {
      return fail("음원 파일이 아니거나 확장자와 형식이 달라요.");
    }

    asset.status = "ready";
    await asset.save();
    res.json({ asset: serializeAsset(asset) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "업로드를 확인하지 못했어요." });
  }
});

/* ───────── 재생 주소 ───────── */
router.get("/:id/url", requireAuth, async (req, res) => {
  try {
    if (!storage.isStorageConfigured()) return storageUnavailable(res);
    if (!isId(req.params.id)) return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    const asset = await Asset.findById(req.params.id).lean();
    if (!asset || asset.status !== "ready") {
      return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    }
    const team = await loadTeamForMember(req, res, asset.teamId);
    if (!team) return;

    // ?download=1: 저장용 (첨부 파일로, 이름은 음원 이름 + 원래 확장자)
    const download = req.query.download === "1";
    const expiresIn = download ? DOWNLOAD_URL_TTL_SECONDS : PLAY_URL_TTL_SECONDS;
    const url = await storage.createDownloadUrl({
      key: asset.objectKey,
      fileName: download ? downloadFileName(asset) : asset.originalName,
      contentType: asset.mimeType,
      expiresIn,
      disposition: download ? "attachment" : "inline",
    });
    res.json({ url, expiresIn });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "재생 주소를 만들지 못했어요." });
  }
});

/* ───────── 이름 바꾸기 ───────── */
router.patch("/:id", requireAuth, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    const asset = await Asset.findById(req.params.id);
    if (!asset || asset.status !== "ready") {
      return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    }
    const team = await loadTeamForMember(req, res, asset.teamId);
    if (!team) return;
    const title = String(req.body?.title ?? "").trim().slice(0, 100);
    if (!title) return res.status(400).json({ message: "이름을 입력해 주세요." });
    asset.title = title;
    await asset.save();
    res.json({ asset: serializeAsset(asset) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "이름을 바꾸지 못했어요." });
  }
});

/* ───────── 삭제: 올린 사람 또는 곡장·부곡장 ───────── */
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    const asset = await Asset.findById(req.params.id);
    if (!asset || asset.status === "deleted") {
      return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    }
    const team = await loadTeamForMember(req, res, asset.teamId);
    if (!team) return;
    const isUploader = String(asset.uploadedBy) === String(req.userId);
    if (!isUploader && !isTeamLeader(team, req.userId)) {
      return res.status(403).json({ message: "올린 사람이나 곡장·부곡장만 지울 수 있어요." });
    }

    asset.status = "deleted";
    asset.deletedAt = new Date();
    await asset.save();
    // 저장소 삭제가 실패해도 목록에서는 빠진다. 남은 파일은 정리 스크립트로 지운다.
    if (storage.isStorageConfigured()) {
      await storage.deleteObject(asset.objectKey).catch((err) => {
        console.error("Storage delete failed:", asset.objectKey, err?.name);
      });
    }
    res.json({ message: "삭제했어요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "삭제하지 못했어요." });
  }
});

module.exports = router;
