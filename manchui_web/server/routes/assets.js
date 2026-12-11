/**
 * 음원 파일 API (저장소: Cloudflare R2).
 *
 * 음원은 대형 하나에 붙는다(scope: choreography). 그 대형을 볼 수 있으면 듣고, 고칠 수 있으면 올리고 지운다.
 * 예전 팀 음원(scope: team)은 팀원이 그대로 쓸 수 있다.
 *
 * 올리기: upload-intents(주소 발급) → 브라우저가 R2 에 직접 PUT → complete(검증)
 * 듣기: :id/url 로 1시간짜리 서명 주소를 받아 <audio> 에 넣는다.
 */
const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Asset = require("../models/Asset");
const Team = require("../models/Team");
const Choreography = require("../models/Choreography");
const { choreographyAccess, isExecutive } = require("../utils/choreographyAccess");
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
/** 대형 하나에 붙일 수 있는 음원 수 */
const MAX_CHOREO_AUDIO_FILES = 5;

const isId = (id) => mongoose.isValidObjectId(id);

function isTeamMember(team, userId) {
  if (!team || !userId) return false;
  return (team.members || []).some((member) => String(member) === String(userId));
}

function serializeAsset(asset) {
  return {
    _id: String(asset._id),
    teamId: asset.teamId ? String(asset.teamId) : null,
    choreographyId: asset.choreographyId ? String(asset.choreographyId) : null,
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

/** 공유 링크로 보는 사람의 키 (?key= 또는 body.key) */
function shareKeyOf(req) {
  const raw = req.query?.key ?? req.body?.key;
  return typeof raw === "string" ? raw : "";
}

/** 대형을 불러와 권한 확인. need: "view" | "edit". 실패하면 응답을 보내고 null */
async function loadChoreoAccess(req, res, choreographyId, need) {
  if (!isId(choreographyId)) {
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  const choreo = await Choreography.findById(choreographyId);
  if (!choreo || choreo.deletedAt) {
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  const access = await choreographyAccess(choreo, req.userId, shareKeyOf(req));
  if (!access.canView) {
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  if (need === "edit" && !access.canEdit) {
    res.status(403).json({ message: "이 대형을 고칠 권한이 없어요." });
    return null;
  }
  return { choreo, ...access };
}

/**
 * 음원 하나에 대한 권한. 대형 음원은 그 대형 권한, 예전 팀 음원은 팀원(지우기는 올린 사람 · 곡장·부곡장).
 * need: "view" | "edit". 실패하면 응답을 보내고 false
 */
async function checkAssetAccess(req, res, asset, need) {
  if (asset.scope === "choreography") {
    return Boolean(await loadChoreoAccess(req, res, asset.choreographyId, need));
  }
  // 임원진은 관리용으로 듣기만
  if (need === "view" && (await isExecutive(req.userId))) return true;
  const team = await loadTeamForMember(req, res, asset.teamId);
  if (!team) return false;
  if (need === "edit") {
    const isUploader = String(asset.uploadedBy) === String(req.userId);
    if (!isUploader && !isTeamLeader(team, req.userId)) {
      res.status(403).json({ message: "올린 사람이나 곡장·부곡장만 바꿀 수 있어요." });
      return false;
    }
  }
  return true;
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

/* ───────── 대형 하나의 음원 목록 ───────── */
router.get("/choreography/:choreoId", requireAuth, async (req, res) => {
  try {
    const loaded = await loadChoreoAccess(req, res, req.params.choreoId, "view");
    if (!loaded) return;
    const { choreo, canEdit } = loaded;
    const own = await Asset.find({ choreographyId: choreo._id, kind: "audio", status: "ready" })
      .sort({ createdAt: -1 })
      .lean();
    // 예전 팀 음원을 쓰던 대형: 지금 붙은 그 음원도 목록에 (지우기는 팀 규칙이라 여기서는 안 됨)
    let legacy = [];
    if (choreo.audioAssetId && !own.some((a) => String(a._id) === String(choreo.audioAssetId))) {
      const old = await Asset.findOne({ _id: choreo.audioAssetId, kind: "audio", status: "ready" }).lean();
      if (old) legacy = [old];
    }
    res.json({
      assets: [
        ...own.map((a) => ({ ...serializeAsset(a), canDelete: canEdit })),
        ...legacy.map((a) => ({ ...serializeAsset(a), canDelete: false })),
      ],
      canEdit,
      limits: {
        maxBytes: MAX_AUDIO_BYTES,
        maxFiles: MAX_CHOREO_AUDIO_FILES,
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

    const { teamId, choreographyId } = req.body || {};
    const fileName = cleanFileName(req.body?.fileName);
    const size = Number(req.body?.size);
    const title = String(req.body?.title ?? "").trim().slice(0, 100);

    // 대형 음원(지금 방식) 또는 예전 팀 음원
    let choreo = null;
    let team = null;
    if (choreographyId) {
      const loaded = await loadChoreoAccess(req, res, choreographyId, "edit");
      if (!loaded) return;
      choreo = loaded.choreo;
    } else {
      team = await loadTeamForMember(req, res, teamId);
      if (!team) return;
    }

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

    if (choreo) {
      const readyCount = await Asset.countDocuments({ choreographyId: choreo._id, status: "ready" });
      if (readyCount >= MAX_CHOREO_AUDIO_FILES) {
        return res.status(400).json({
          message: `대형 하나에 음원은 ${MAX_CHOREO_AUDIO_FILES}개까지 올릴 수 있어요. 안 쓰는 음원을 지워 주세요.`,
        });
      }
    } else {
      const readyCount = await Asset.countDocuments({ teamId: team._id, status: "ready" });
      if (readyCount >= MAX_TEAM_AUDIO_FILES) {
        return res.status(400).json({
          message: `팀 음원은 ${MAX_TEAM_AUDIO_FILES}개까지 올릴 수 있어요. 안 쓰는 음원을 지워 주세요.`,
        });
      }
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
    const objectKey = choreo
      ? `choreographies/${choreo._id}/audio/${crypto.randomUUID()}.${type.ext}`
      : `teams/${team._id}/audio/${crypto.randomUUID()}.${type.ext}`;
    const asset = await Asset.create({
      kind: "audio",
      scope: choreo ? "choreography" : "team",
      // 팀 대형 음원도 teamId 를 남겨 팀을 지울 때 함께 정리된다
      teamId: choreo ? choreo.teamId ?? null : team._id,
      choreographyId: choreo ? choreo._id : null,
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

    if (!(await checkAssetAccess(req, res, asset, asset.scope === "choreography" ? "edit" : "view"))) return;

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
    if (!(await checkAssetAccess(req, res, asset, "view"))) return;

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
    if (!(await checkAssetAccess(req, res, asset, asset.scope === "choreography" ? "edit" : "view"))) return;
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

/* ───────── 삭제: 대형 음원은 그 대형을 고칠 수 있는 사람, 예전 팀 음원은 올린 사람 또는 곡장·부곡장 ───────── */
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    const asset = await Asset.findById(req.params.id);
    if (!asset || asset.status === "deleted") {
      return res.status(404).json({ message: "파일을 찾을 수 없습니다." });
    }
    if (!(await checkAssetAccess(req, res, asset, "edit"))) return;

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
