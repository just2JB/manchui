/** 백업: 목록 · 지금 버전 저장 · 지우기 · 되돌리기. 버전 이름 · 만든 사람이 나오므로 고칠 수 있는 사람만 본다 */
const express = require("express");
const ChoreographyBackup = require("../../models/ChoreographyBackup");
const { formationCreateLimiter } = require("../../middleware/rateLimits");
const { HttpError, handle } = require("../../utils/http");
const { choreographyFor, isId } = require("../../utils/formation/access");
const { resolveAudioAssetId } = require("../../utils/formation/audio");
const { writeAutoBackup, writeManualBackup } = require("../../utils/formation/backups");
const { cleanContent, conflict, saveVersion, serializeFull, versionFrom } = require("../../utils/formation/document");
const { userNameMap } = require("../../utils/formation/lists");

const router = express.Router();

const NOT_FOUND = "백업을 찾을 수 없어요.";
const editable = (req) => choreographyFor(req, req.params.id, { edit: true });

function serializeBackup(b, names) {
  const snap = b.snapshot || {};
  return {
    _id: String(b._id),
    kind: b.kind,
    label: b.label || "",
    createdAt: b.createdAt,
    createdByName: names.get(String(b.createdBy)) || "",
    title: snap.title || "",
    dancerCount: Array.isArray(snap.dancers) ? snap.dancers.length : 0,
    formationCount: Array.isArray(snap.formations) ? snap.formations.length : 0,
  };
}

router.get("/:id/backups", handle("백업 목록을 불러오지 못했어요.", async (req, res) => {
  const { choreo } = await editable(req);
  const backups = await ChoreographyBackup.find({ choreographyId: choreo._id })
    .sort({ createdAt: -1 })
    .select("kind label createdAt createdBy snapshot.title snapshot.dancers.id snapshot.formations.id")
    .lean();
  const names = await userNameMap(backups.map((b) => b.createdBy));
  res.json({ backups: backups.map((b) => serializeBackup(b, names)) });
}));

/** 지금 버전 저장 (이름을 붙여 보관) */
router.post("/:id/backups", formationCreateLimiter, handle("버전을 저장하지 못했어요.", async (req, res) => {
  const { choreo } = await editable(req);
  const backup = await writeManualBackup(choreo, req.actor.authorId, req.body?.label);
  res.status(201).json({ backup: serializeBackup(backup, await userNameMap([req.actor.authorId])) });
}));

router.delete("/:id/backups/:backupId", handle("지우지 못했어요.", async (req, res) => {
  const { choreo } = await editable(req);
  if (!isId(req.params.backupId)) throw new HttpError(404, NOT_FOUND);
  await ChoreographyBackup.deleteOne({ _id: req.params.backupId, choreographyId: choreo._id });
  res.json({ message: "지웠어요." });
}));

/** 이 시점으로 되돌리기 (지금 모습은 자동 백업으로 남긴다) */
router.post("/:id/backups/:backupId/restore", formationCreateLimiter, handle("되돌리지 못했어요.", async (req, res) => {
  const { choreo, team } = await editable(req);
  const { backupId } = req.params;
  const backup = isId(backupId) ? await ChoreographyBackup.findOne({ _id: backupId, choreographyId: choreo._id }).lean() : null;
  if (!backup) throw new HttpError(404, NOT_FOUND);
  const version = versionFrom(req.body);
  // 버전이 이미 어긋났으면 '되돌리기 전' 백업도 남기지 않는다
  if (choreo.version !== version) throw conflict(choreo);

  // 예전 데이터라도 지금 규칙으로 한 번 더 정리해서 넣는다
  const content = cleanContent(backup.snapshot, team, "이 백업은 되돌릴 수 없어요.");
  const audioAssetId = await resolveAudioAssetId(backup.snapshot?.audioAssetId, choreo);
  await writeAutoBackup(choreo, req.actor.authorId, "되돌리기 전");
  res.json({ choreography: serializeFull(await saveVersion(req.actor, choreo, version, { ...content, audioAssetId })) });
}));

module.exports = router;
