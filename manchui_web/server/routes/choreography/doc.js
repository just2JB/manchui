/** 대형 하나: 열기 · 저장 · 휴지통으로 · 복사 */
const express = require("express");
const { formationSaveLimiter, formationCreateLimiter } = require("../../middleware/rateLimits");
const { handle } = require("../../utils/http");
const { choreographyFor, teamForEditor } = require("../../utils/formation/access");
const { audioToCopy, copyAudioFor, resolveAudioAssetId } = require("../../utils/formation/audio");
const { maybeAutoBackup } = require("../../utils/formation/backups");
const {
  cleanContent,
  contentOf,
  createChoreography,
  saveVersion,
  serializeFull,
  versionFrom,
} = require("../../utils/formation/document");
const { assertRoomForAudio } = require("../../utils/formation/quota");
const { moveToTrash } = require("../../utils/formation/trash");

const router = express.Router();

router.get("/:id", handle("대형을 불러오지 못했어요.", async (req, res) => {
  const { choreo, canEdit, owner } = await choreographyFor(req, req.params.id);
  res.json({ choreography: serializeFull(choreo, owner), canEdit });
}));

/** 저장 (version 이 맞을 때만) */
router.put("/:id", formationSaveLimiter, handle("저장하지 못했어요.", async (req, res) => {
  const { choreo, team } = await choreographyFor(req, req.params.id, { edit: true });
  const version = versionFrom(req.body);
  const content = cleanContent(req.body, team);
  const audioAssetId = await resolveAudioAssetId(req.body?.audioAssetId, choreo);
  const saved = await saveVersion(req.actor, choreo, version, { ...content, audioAssetId });
  // 백업이 실패해도 저장은 된 것이므로 응답은 그대로
  await maybeAutoBackup(choreo, req.actor.authorId).catch((err) => console.error(err));
  res.json({ version: saved.version, updatedAt: saved.updatedAt });
}));

/** 바로 지우지 않고 휴지통으로 (보관 기간이 지나면 완전 삭제) */
router.delete("/:id", handle("삭제하지 못했어요.", async (req, res) => {
  const { choreo, team } = await choreographyFor(req, req.params.id, { edit: true });
  await moveToTrash(choreo, team, req.actor.authorId);
  res.json({ message: "휴지통으로 옮겼어요.", purgeAt: choreo.purgeAt });
}));

/** 복사: 개인 → 내 팀, 팀(또는 공유받은 개인) → 내 개인. 새 이름(title)을 줄 수 있다 (예: "… 복사본") */
router.post("/:id/copy", formationCreateLimiter, handle("복사하지 못했어요.", async (req, res) => {
  const { choreo } = await choreographyFor(req, req.params.id);
  const { teamId, title } = req.body || {};
  const team = teamId ? await teamForEditor(req, teamId, "그 팀 대형을 편집할 권한이 없어요.") : null;
  const audio = await audioToCopy(choreo);
  if (audio) await assertRoomForAudio({ teamId: team?._id, actor: req.actor }, audio.size);

  const content = contentOf(choreo);
  if (typeof title === "string" && title.trim()) content.title = title;
  const doc = await createChoreography(req.actor, content, team);
  // 붙어 있던 음원도 새 대형 몫으로 한 벌 복사
  const audioAssetId = audio && (await copyAudioFor(audio, doc, req.actor.authorId));
  if (audioAssetId) {
    doc.audioAssetId = audioAssetId;
    await doc.save();
  }
  res.status(201).json({ choreography: serializeFull(doc, true) });
}));

module.exports = router;
