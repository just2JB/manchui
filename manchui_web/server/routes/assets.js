/**
 * 음원 파일 API (저장소: Cloudflare R2).
 *
 * 음원은 대형 하나에 붙는다(scope: choreography). 그 대형을 볼 수 있으면 듣고, 고칠 수 있으면 올리고 지운다.
 * 예전 팀 음원(scope: team)은 새로 올리지 않고, 있던 것은 팀원이 그대로 듣고 지운다.
 *
 * 올리기: upload-intents(주소 발급) → 브라우저가 R2 에 직접 PUT → complete(검증)
 * 듣기: :id/url 로 1시간짜리 서명 주소를 받아 <audio> 에 넣는다.
 */
const path = require("path");
const express = require("express");
const Asset = require("../models/Asset");
const requireExecutive = require("../middleware/requireExecutive");
const requireFormationAuth = require("../middleware/requireFormationAuth");
const { formationCreateLimiter } = require("../middleware/rateLimits");
const storage = require("../services/storage");
const { HttpError, handle } = require("../utils/http");
const { isTeamLeader } = require("../utils/teamRoles");
const { deleteAssets } = require("../utils/teamAssets");
const { choreographyFor, isId, teamForMember } = require("../utils/formation/access");
const { isSelf } = require("../utils/formation/actor");
const { newAudioKey } = require("../utils/formation/audio");
const { assertRoomForAudio } = require("../utils/formation/quota");
const {
  MAX_AUDIO_BYTES,
  SUPPORTED_AUDIO_EXTENSIONS,
  resolveAudioType,
  matchesAudioSignature,
  extensionOf,
  cleanFileName,
} = require("../utils/audioFiles");

const router = express.Router();

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
const PLAY_URL_TTL_SECONDS = 60 * 60; // 재생 중 앞뒤로 이동해도 끊기지 않게 넉넉히
/** 다운로드 주소는 바로 쓰므로 짧게 */
const DOWNLOAD_URL_TTL_SECONDS = 5 * 60;
const MAX_PENDING_PER_USER = 5;
const PENDING_WINDOW_MS = 10 * 60 * 1000;
/** 대형 하나에 붙일 수 있는 음원 수 */
const MAX_CHOREO_AUDIO_FILES = 5;
const TOO_MANY_FILES = `대형 하나에 음원은 ${MAX_CHOREO_AUDIO_FILES}개까지 올릴 수 있어요. 안 쓰는 음원을 지워 주세요.`;
const hasTooManyFiles = async (choreographyId) =>
  (await Asset.countDocuments({ choreographyId, status: "ready" })) >= MAX_CHOREO_AUDIO_FILES;

/** 내려받을 파일 이름: 음원 제목(파일 이름에 못 쓰는 글자는 _) + 원래 확장자 */
function downloadFileName(asset) {
  const original = String(asset.originalName || "audio");
  const ext = path.extname(original);
  const title = String(asset.title || "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 100);
  if (!title) return original;
  return ext && !title.toLowerCase().endsWith(ext.toLowerCase()) ? `${title}${ext}` : title;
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

function assertStorage() {
  if (!storage.isStorageConfigured()) throw new HttpError(503, "음원 저장소가 아직 준비되지 않았어요. 잠시 뒤 다시 해 주세요.");
}

/** 주소에 적힌 음원. 없거나 지웠으면 404 */
async function assetFor(req) {
  const asset = isId(req.params.id) ? await Asset.findById(req.params.id) : null;
  if (!asset || asset.status === "deleted") throw new HttpError(404, "파일을 찾을 수 없습니다.");
  return asset;
}

/** 음원 하나에 대한 권한: 대형 음원은 그 대형 권한, 예전 팀 음원은 팀원(지우기는 올린 사람 · 곡장·부곡장) */
async function checkAssetAccess(req, asset, { edit = false } = {}) {
  if (asset.scope === "choreography") return choreographyFor(req, asset.choreographyId, { edit });
  const team = await teamForMember(req, asset.teamId);
  if (edit && !isSelf(req.actor, asset.uploadedBy) && !isTeamLeader(team, req.actor.memberId)) {
    throw new HttpError(403, "올린 사람이나 곡장·부곡장만 바꿀 수 있어요.");
  }
}

/* ───────── 임원진: 저장소 연결 확인 ───────── */
router.get("/status", requireExecutive, async (req, res) => {
  if (!storage.isStorageConfigured()) return res.json({ configured: false, reachable: false });
  try {
    await storage.checkBucket();
    res.json({ configured: true, reachable: true, bucket: storage.getBucket() });
  } catch (err) {
    console.error("Storage check failed:", err?.name, err?.message);
    res.json({ configured: true, reachable: false, error: err?.name || "Error" });
  }
});

// 여기부터는 대형 서비스: 만취 계정과 대형 앱 계정 모두
router.use(requireFormationAuth);

/* ───────── 대형 하나의 음원 목록 ───────── */
router.get("/choreography/:choreoId", handle("음원 목록을 불러오지 못했어요.", async (req, res) => {
  const { choreo, canEdit } = await choreographyFor(req, req.params.choreoId);
  const own = await Asset.find({ choreographyId: choreo._id, kind: "audio", status: "ready" }).sort({ createdAt: -1 }).lean();
  // 예전 팀 음원을 쓰던 대형: 지금 붙은 그 음원도 목록에 (지우기는 팀 규칙이라 여기서는 안 됨)
  const attached = choreo.audioAssetId && String(choreo.audioAssetId);
  const legacy =
    attached && !own.some((a) => String(a._id) === attached)
      ? await Asset.find({ _id: attached, kind: "audio", status: "ready" }).lean()
      : [];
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
}));

/* ───────── 1) 올릴 주소 발급 ───────── */
router.post("/upload-intents", formationCreateLimiter, handle("업로드를 준비하지 못했어요.", async (req, res) => {
  assertStorage();
  const { choreo } = await choreographyFor(req, req.body?.choreographyId, { edit: true });

  const fileName = cleanFileName(req.body?.fileName);
  const type = resolveAudioType(fileName);
  if (!fileName || !type) throw new HttpError(400, `지원하는 음원 형식: ${SUPPORTED_AUDIO_EXTENSIONS.join(", ")}`);
  const size = Number(req.body?.size);
  if (!Number.isInteger(size) || size <= 0 || size > MAX_AUDIO_BYTES) {
    throw new HttpError(400, `음원은 ${Math.round(MAX_AUDIO_BYTES / 1024 / 1024)}MB 이하만 올릴 수 있어요.`);
  }
  if (await hasTooManyFiles(choreo._id)) throw new HttpError(400, TOO_MANY_FILES);
  await assertRoomForAudio({ teamId: choreo.teamId, actor: req.actor }, size);
  const pending = await Asset.countDocuments({
    uploadedBy: { $in: req.actor.ids },
    status: "pending",
    createdAt: { $gte: new Date(Date.now() - PENDING_WINDOW_MS) },
  });
  if (pending >= MAX_PENDING_PER_USER) throw new HttpError(429, "올리는 중인 파일이 너무 많아요. 잠시 뒤 다시 시도해 주세요.");

  const title = String(req.body?.title ?? "").trim().slice(0, 100);
  const asset = await Asset.create({
    kind: "audio",
    scope: "choreography",
    // 팀 대형 음원도 teamId 를 남겨 팀을 지울 때 함께 정리된다
    teamId: choreo.teamId ?? null,
    choreographyId: choreo._id,
    objectKey: newAudioKey(choreo._id, type.ext),
    originalName: fileName,
    title: title || fileName.replace(/\.[^.]+$/, ""),
    mimeType: type.mimeType,
    size,
    uploadedBy: req.actor.authorId,
    status: "pending",
  });
  const uploadUrl = await storage.createUploadUrl({
    key: asset.objectKey,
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
}));

/* ───────── 2) 업로드 완료 확인 ───────── */

/** 올린 파일이 맞지 않으면 그 까닭, 맞으면 null */
async function whyBadUpload(asset, head) {
  if (Number(head.ContentLength) !== asset.size || head.ContentLength > MAX_AUDIO_BYTES) {
    return "올린 파일 크기가 맞지 않아요. 다시 올려 주세요.";
  }
  const firstBytes = await storage.readObjectHead(asset.objectKey, 64);
  if (!matchesAudioSignature(extensionOf(asset.objectKey), firstBytes)) return "음원 파일이 아니거나 확장자와 형식이 달라요.";
  // 주소를 여러 개 받아 두고 한꺼번에 올렸을 수 있다
  return asset.scope === "choreography" && (await hasTooManyFiles(asset.choreographyId)) ? TOO_MANY_FILES : null;
}

router.post("/:id/complete", formationCreateLimiter, handle("업로드를 확인하지 못했어요.", async (req, res) => {
  assertStorage();
  const asset = await assetFor(req);
  if (!isSelf(req.actor, asset.uploadedBy)) throw new HttpError(403, "본인이 올린 파일만 확인할 수 있습니다.");
  if (asset.status === "ready") return res.json({ asset: serializeAsset(asset) });
  if (asset.status === "failed") throw new HttpError(400, "확인에 실패한 파일이에요. 다시 올려 주세요.");
  await checkAssetAccess(req, asset, { edit: true });

  const head = await storage.headObject(asset.objectKey);
  if (!head) throw new HttpError(400, "업로드가 아직 끝나지 않았어요.");
  const problem = await whyBadUpload(asset, head);
  asset.status = problem ? "failed" : "ready";
  await asset.save();
  if (problem) {
    await storage.deleteObject(asset.objectKey).catch(() => {});
    throw new HttpError(400, problem);
  }
  res.json({ asset: serializeAsset(asset) });
}));

/* ───────── 재생 주소 ───────── */
router.get("/:id/url", handle("재생 주소를 만들지 못했어요.", async (req, res) => {
  assertStorage();
  const asset = await assetFor(req);
  if (asset.status !== "ready") throw new HttpError(404, "파일을 찾을 수 없습니다.");
  await checkAssetAccess(req, asset);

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
}));

/* ───────── 삭제 ───────── */
router.delete("/:id", handle("삭제하지 못했어요.", async (req, res) => {
  const asset = await assetFor(req);
  await checkAssetAccess(req, asset, { edit: true });
  // 저장소 삭제가 실패해도 목록에서는 빠진다. 남은 파일은 나중에 다시 지운다
  await deleteAssets({ _id: asset._id });
  res.json({ message: "삭제했어요." });
}));

module.exports = router;
