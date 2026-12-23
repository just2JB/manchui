/**
 * 안무(대형) API. 팀 대형과 개인 대형.
 *
 * 팀 대형 — 보기: 팀원 누구나. 편집: 곡장·부곡장, 그리고 팀 설정이 "팀원 모두"일 때 팀원.
 * 개인 대형 — 보기 · 편집: 주인 (연동한 만취 계정과 대형 앱 계정은 한 사람). 공유 링크 키(?key=)를 아는 로그인 계정은 보기만.
 * 저장은 version 을 맞춰야 한다 (다른 사람이 먼저 저장했으면 409).
 */
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const Choreography = require("../models/Choreography");
const ChoreographyBackup = require("../models/ChoreographyBackup");
const FormationComment = require("../models/FormationComment");
const Team = require("../models/Team");
const Asset = require("../models/Asset");
const User = require("../models/User");
const FormationAccount = require("../models/FormationAccount");
const storage = require("../services/storage");
const { choreographyAccess } = require("../utils/choreographyAccess");
const requireFormationAuth = require("../middleware/requireFormationAuth");
const { isSelf } = require("../utils/formationActor");
const { isTeamLeader } = require("../utils/teamRoles");
const { reportLimiter } = require("../middleware/rateLimits");
const { hasBadWords } = require("../utils/badWords");
const { authorMap } = require("../utils/formationAuthors");
const { visibleTo, isMuted, block, reportComment } = require("../utils/formationModeration");
const { removeChoreography, deleteChoreographyAudio, sweepUnusedAssets } = require("../utils/teamAssets");
const { LEFT_MEMBER } = require("../utils/userCleanup");
const {
  EDIT_POLICIES,
  editPolicyOf,
  canEditChoreography,
  isTeamMember,
  cleanChoreographyPayload,
  cleanMultiline,
} = require("../utils/choreography");

const router = express.Router();

const MAX_CHOREOGRAPHIES_PER_TEAM = 100;
const MAX_PERSONAL_CHOREOGRAPHIES = 100;

/* 백업: 저장할 때 10분에 한 번 자동, 최근 10개 보관. 직접 저장은 안무당 50개까지 */
const AUTO_BACKUP_INTERVAL_MS = 10 * 60 * 1000;
const AUTO_BACKUP_KEEP = 10;
const MANUAL_BACKUP_MAX = 50;
const BACKUP_LABEL_MAX = 40;

/* 대형 메모: 팀원 누구나. 지우기는 쓴 사람이나 편집 권한자 */
const COMMENT_TEXT_MAX = 500;
const COMMENT_MAX_PER_CHOREO = 2000;

function snapshotOf(doc) {
  return {
    title: doc.title,
    stage: doc.stage,
    dancers: doc.dancers,
    formations: doc.formations,
    audioAssetId: doc.audioAssetId ? String(doc.audioAssetId) : null,
    bpm: doc.bpm ?? null,
    beatOffsetMs: doc.beatOffsetMs ?? 0,
    tempoChanges: doc.tempoChanges ?? [],
  };
}

/** 자동 백업 하나 남기고 오래된 자동 백업은 정리 */
async function writeAutoBackup(choreo, userId, label = "") {
  await ChoreographyBackup.create({
    choreographyId: choreo._id,
    teamId: choreo.teamId,
    kind: "auto",
    label,
    version: choreo.version,
    snapshot: snapshotOf(choreo),
    createdBy: userId,
  });
  const stale = await ChoreographyBackup.find({ choreographyId: choreo._id, kind: "auto" })
    .sort({ createdAt: -1 })
    .skip(AUTO_BACKUP_KEEP)
    .select("_id")
    .lean();
  if (stale.length > 0) {
    await ChoreographyBackup.deleteMany({ _id: { $in: stale.map((b) => b._id) } });
  }
}

/** 마지막 자동 백업이 10분보다 오래됐으면 (바뀌기 전) 지금 모습을 남긴다 */
async function maybeAutoBackup(choreo, userId) {
  const last = await ChoreographyBackup.findOne({ choreographyId: choreo._id, kind: "auto" })
    .sort({ createdAt: -1 })
    .select("createdAt")
    .lean();
  if (last && Date.now() - new Date(last.createdAt).getTime() < AUTO_BACKUP_INTERVAL_MS) return;
  await writeAutoBackup(choreo, userId);
}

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

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(String(id ?? ""));
}

/** 팀원만 통과. 아니면 응답을 보내고 null */
async function loadTeamForMember(req, res, teamId) {
  if (!isValidId(teamId)) {
    res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    return null;
  }
  const team = await Team.findById(teamId);
  if (!team) {
    res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    return null;
  }
  if (!isTeamMember(team, req.actor.memberId)) {
    res.status(403).json({ message: "팀원만 볼 수 있어요." });
    return null;
  }
  return team;
}

/**
 * 안무 하나와 볼 수 있는지 · 고칠 수 있는지. 볼 수 없으면 응답을 보내고 null.
 *  팀 대형: 팀원만 (team 함께), 개인 대형: 주인 또는 공유 키(?key=)를 가진 사람 (team 은 null)
 */
async function loadChoreographyForMember(req, res, { trashed = false } = {}) {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  const choreo = await Choreography.findById(id);
  // 휴지통에 있는 대형은 휴지통 화면(되살리기 · 완전 삭제)에서만
  if (!choreo || Boolean(choreo.deletedAt) !== trashed) {
    res.status(404).json({ message: trashed ? "휴지통에 없는 대형이에요." : "대형을 찾을 수 없어요." });
    return null;
  }
  if (choreo.teamId) {
    // 팀 대형: 팀이 없거나 팀원이 아니면 그 이유를 알려 준다
    const team = await loadTeamForMember(req, res, choreo.teamId);
    if (!team) return null;
    return { choreo, team, canEdit: canEditChoreography(team, req.actor.memberId), owner: false };
  }
  const key = typeof req.query?.key === "string" ? req.query.key : "";
  const access = await choreographyAccess(choreo, req.actor, key);
  if (!access.canView) {
    // 개인 대형은 있는지조차 알리지 않는다
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  return { choreo, team: null, canEdit: access.canEdit, owner: access.owner };
}

/**
 * 연결할 음원: 이 대형에 붙은 음원, 또는 (팀 대형이면) 예전 팀 음원 중 업로드가 끝난 것만. 아니면 null (연결 해제).
 * 나중에 음원이 지워져도 저장이 막히지 않도록 오류 대신 null 로 둔다.
 */
async function resolveAudioAssetId(raw, choreo) {
  if (!raw || !isValidId(raw) || !choreo) return null;
  const owners = [{ choreographyId: choreo._id }];
  if (choreo.teamId) owners.push({ scope: "team", teamId: choreo.teamId });
  const asset = await Asset.findOne({ _id: raw, kind: "audio", status: "ready", $or: owners }).select("_id");
  return asset ? asset._id : null;
}

/** 복사한 대형에도 음원을 따로 한 벌 (저장소에서 파일 복사). 안 되면 null */
async function copyAudioFor(sourceAssetId, sourceChoreo, target, userId) {
  const assetId = await resolveAudioAssetId(sourceAssetId, sourceChoreo);
  if (!assetId || !storage.isStorageConfigured()) return null;
  const asset = await Asset.findById(assetId).lean();
  if (!asset) return null;
  const ext = String(asset.objectKey).split(".").pop();
  const objectKey = `choreographies/${target._id}/audio/${crypto.randomUUID()}.${ext}`;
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
    uploadedBy: userId,
    status: "ready",
  });
  return copy._id;
}


/** 만취 계정 · 대형 앱 계정의 이름 */
async function userNameMap(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (unique.length === 0) return new Map();
  const [users, accounts] = await Promise.all([
    User.find({ _id: { $in: unique } }).select("username Identification").lean(),
    FormationAccount.find({ _id: { $in: unique } }).select("name").lean(),
  ]);
  return new Map([
    ...users.map((u) => [String(u._id), u.username || u.Identification || ""]),
    ...accounts.map((a) => [String(a._id), a.name]),
  ]);
}

function serializeSummary(doc, names) {
  return {
    _id: String(doc._id),
    title: doc.title,
    dancerCount: Array.isArray(doc.dancers) ? doc.dancers.length : 0,
    formationCount: doc.formationCount ?? (Array.isArray(doc.formations) ? doc.formations.length : 0),
    updatedAt: doc.updatedAt,
    updatedByName: names.get(String(doc.updatedBy ?? doc.createdBy)) || "",
    ...(doc.first !== undefined ? { preview: previewOf(doc) } : {}),
  };
}

/** 카드 미리보기: 첫 대형의 무대 크기와 점(위치 · 색)만 */
function previewOf(doc) {
  const w = Number(doc.stage?.width) || 10;
  const h = Number(doc.stage?.depth) || 8;
  const positions = doc.first?.positions || {};
  const round = (v) => Math.round(Number(v) * 100) / 100;
  const dots = (doc.dancers || [])
    .map((d) => {
      const p = positions[d.id];
      if (!p || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) return null;
      return { x: round(p.x), y: round(p.y), c: d.color || null };
    })
    .filter(Boolean);
  return { w, h, dots };
}

/** 목록용: 대형 전부 대신 개수와 첫 대형만 (미리보기) */
const SUMMARY_PROJECT = {
  title: 1,
  teamId: 1,
  ownerId: 1,
  shareKey: 1,
  updatedAt: 1,
  updatedBy: 1,
  createdBy: 1,
  stage: 1,
  dancers: { $map: { input: { $ifNull: ["$dancers", []] }, as: "d", in: { id: "$$d.id", color: "$$d.color" } } },
  formationCount: { $size: { $ifNull: ["$formations", []] } },
  first: { $ifNull: [{ $arrayElemAt: ["$formations", 0] }, null] },
};
function findSummaries(match) {
  return Choreography.aggregate([{ $match: { deletedAt: null, ...match } }, { $sort: { updatedAt: -1 } }, { $project: SUMMARY_PROJECT }]);
}
const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

/** owner: 보는 사람이 주인일 때만 공유 키를 알려 준다 */
function serializeFull(doc, owner = false) {
  const personal = !doc.teamId;
  return {
    _id: String(doc._id),
    teamId: doc.teamId ? String(doc.teamId) : null,
    personal,
    ownerId: doc.ownerId ? String(doc.ownerId) : null,
    shareKey: personal && owner ? doc.shareKey || null : null,
    title: doc.title,
    stage: doc.stage,
    dancers: doc.dancers,
    formations: doc.formations,
    audioAssetId: doc.audioAssetId ? String(doc.audioAssetId) : null,
    bpm: doc.bpm ?? null,
    beatOffsetMs: doc.beatOffsetMs ?? 0,
    tempoChanges: doc.tempoChanges ?? [],
    version: doc.version,
    updatedAt: doc.updatedAt,
  };
}

/* ───────── 팀 안무 목록 ───────── */
router.get("/team/:teamId", requireFormationAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    const docs = await findSummaries({ teamId: team._id });
    const names = await userNameMap(docs.map((d) => d.updatedBy ?? d.createdBy));
    res.json({
      choreographies: docs.map((d) => serializeSummary(d, names)),
      canEdit: canEditChoreography(team, req.actor.memberId),
      editPolicy: editPolicyOf(team),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형 목록을 불러오지 못했어요." });
  }
});

/* ───────── 편집 권한 설정 (곡장·부곡장) ───────── */
/** 대형 서비스가 쓰는 팀 정보: 이름 · 색 · 팀원 이름 (대형을 만들 때 인원을 채운다) */
router.get("/team/:teamId/info", requireFormationAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    const members = await User.find({ _id: { $in: team.members } }).select("username Identification").lean();
    res.json({
      team: {
        _id: String(team._id),
        name: team.name,
        teamColor: team.teamColor ?? null,
        members: members.map((m) => ({ _id: String(m._id), username: m.username || m.Identification || "" })),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "팀 정보를 불러오지 못했어요." });
  }
});

router.put("/team/:teamId/policy", requireFormationAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    if (!isTeamLeader(team, req.actor.memberId)) {
      return res.status(403).json({ message: "곡장·부곡장만 바꿀 수 있어요." });
    }
    const policy = String(req.body?.policy ?? "");
    if (!EDIT_POLICIES.includes(policy)) {
      return res.status(400).json({ message: "설정 값이 올바르지 않아요." });
    }
    team.formationEditPolicy = policy;
    await team.save();
    res.json({ editPolicy: policy });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "설정을 저장하지 못했어요." });
  }
});

/* ───────── 새 안무 ───────── */
router.post("/team/:teamId", requireFormationAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    if (!canEditChoreography(team, req.actor.memberId)) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    const count = await Choreography.countDocuments({ teamId: team._id, deletedAt: null });
    if (count >= MAX_CHOREOGRAPHIES_PER_TEAM) {
      return res
        .status(400)
        .json({ message: `대형은 팀당 ${MAX_CHOREOGRAPHIES_PER_TEAM}개까지 만들 수 있어요.` });
    }
    const cleaned = cleanChoreographyPayload(req.body, team);
    if (!cleaned.ok) return res.status(400).json({ message: cleaned.message });
    const doc = await Choreography.create({
      ...cleaned.value,
      // 음원은 대형을 만든 뒤 그 대형에 올린다
      audioAssetId: null,
      teamId: team._id,
      createdBy: req.actor.authorId,
      updatedBy: req.actor.authorId,
    });
    res.status(201).json({ choreography: serializeFull(doc) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형을 만들지 못했어요." });
  }
});

/* ───────── 개인 대형 목록 · 새로 ───────── */
/** 내가 속한 팀 (만취 계정이 없는 대형 앱 계정은 팀이 없다) */
async function teamsOf(actor) {
  if (!actor.memberId) return [];
  return Team.find({ members: { $in: [toObjectId(actor.memberId), actor.memberId] } }).lean();
}

/** 대형 서비스 홈: 내가 속한 모든 팀의 대형을 한 번에 (팀 이름 · 색 · 편집 권한 함께) */
router.get("/my-teams", requireFormationAuth, async (req, res) => {
  try {
    const teams = await teamsOf(req.actor);
    const docs = teams.length ? await findSummaries({ teamId: { $in: teams.map((t) => t._id) } }) : [];
    const names = await userNameMap(docs.map((d) => d.updatedBy ?? d.createdBy));
    res.json({
      teams: teams.map((t) => ({
        _id: String(t._id),
        name: t.name,
        teamColor: t.teamColor ?? null,
        canEdit: canEditChoreography(t, req.actor.memberId),
      })),
      choreographies: docs.map((d) => ({ ...serializeSummary(d, names), teamId: String(d.teamId) })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "팀 대형을 불러오지 못했어요." });
  }
});

/* ───────── 휴지통 ───────── */
const TRASH_DAYS = [7, 14, 30];
const DAY_MS = 24 * 60 * 60 * 1000;
const cleanTrashDays = (v) => (TRASH_DAYS.includes(Number(v)) ? Number(v) : 30);

/** 만취 계정 · 대형 앱 계정의 보관 기간 */
async function personalTrashDays(id) {
  const settings = "formationTrashDays";
  const owner = (await User.findById(id).select(settings).lean()) || (await FormationAccount.findById(id).select(settings).lean());
  return cleanTrashDays(owner?.formationTrashDays);
}

/** 보관 기간: 팀 대형은 팀 설정, 개인 대형은 주인 설정 */
async function trashDaysFor(choreo, team) {
  if (choreo.teamId) {
    const t = team || (await Team.findById(choreo.teamId).select("formationTrashDays").lean());
    return cleanTrashDays(t?.formationTrashDays);
  }
  return personalTrashDays(choreo.ownerId);
}

/** 보관 기간이 지난 대형 완전 삭제 (휴지통을 열 때 · 한 시간마다) */
async function purgeExpired() {
  const expired = await Choreography.find({ deletedAt: { $ne: null }, purgeAt: { $lte: new Date() } })
    .select("_id")
    .limit(200)
    .lean();
  for (const doc of expired) await removeChoreography(doc._id);
  return expired.length;
}
const purgeTimer = setInterval(() => {
  if (mongoose.connection.readyState !== 1) return;
  purgeExpired().catch((err) => console.error("formation trash purge failed:", err?.message));
  sweepUnusedAssets().catch((err) => console.error("asset sweep failed:", err?.message));
}, 60 * 60 * 1000);
purgeTimer.unref?.();

function serializeTrashed(d, names) {
  return {
    _id: String(d._id),
    title: d.title,
    teamId: d.teamId ? String(d.teamId) : null,
    dancerCount: Array.isArray(d.dancers) ? d.dancers.length : 0,
    formationCount: Array.isArray(d.formations) ? d.formations.length : 0,
    deletedAt: d.deletedAt,
    purgeAt: d.purgeAt,
    deletedByName: names.get(String(d.deletedBy)) || "",
  };
}

/** 내 휴지통: 내 대형 + 편집할 수 있는 팀의 대형 */
router.get("/trash", requireFormationAuth, async (req, res) => {
  try {
    await purgeExpired();
    const [days, teams] = await Promise.all([personalTrashDays(req.actor.id), teamsOf(req.actor)]);
    const editable = teams.filter((t) => canEditChoreography(t, req.actor.memberId));
    const select = "title teamId ownerId dancers.id formations.id deletedAt deletedBy purgeAt";
    const [mine, teamDocs] = await Promise.all([
      Choreography.find({ ownerId: { $in: req.actor.ids }, teamId: null, deletedAt: { $ne: null } }).select(select).sort({ deletedAt: -1 }).lean(),
      editable.length
        ? Choreography.find({ teamId: { $in: editable.map((t) => t._id) }, deletedAt: { $ne: null } })
            .select(select)
            .sort({ deletedAt: -1 })
            .lean()
        : [],
    ]);
    const names = await userNameMap([...mine, ...teamDocs].map((d) => d.deletedBy));
    res.json({
      personal: { days, items: mine.map((d) => serializeTrashed(d, names)) },
      teams: editable.map((t) => ({
        _id: String(t._id),
        name: t.name,
        teamColor: t.teamColor ?? null,
        days: cleanTrashDays(t.formationTrashDays),
        canSetDays: isTeamLeader(t, req.actor.memberId),
        items: teamDocs.filter((d) => String(d.teamId) === String(t._id)).map((d) => serializeTrashed(d, names)),
      })),
      dayOptions: TRASH_DAYS,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "휴지통을 불러오지 못했어요." });
  }
});

/** 보관 기간 바꾸기: teamId 없으면 내 휴지통, 있으면 그 팀 (곡장 · 부곡장만). 이미 있는 것도 새 기간으로 */
router.put("/trash/days", requireFormationAuth, async (req, res) => {
  try {
    const days = Number(req.body?.days);
    if (!TRASH_DAYS.includes(days)) return res.status(400).json({ message: "보관 기간은 7 · 14 · 30일 중에서 골라 주세요." });
    let match;
    if (req.body?.teamId) {
      const team = await loadTeamForMember(req, res, req.body.teamId);
      if (!team) return;
      if (!isTeamLeader(team, req.actor.memberId)) {
        return res.status(403).json({ message: "팀 휴지통 보관 기간은 곡장 · 부곡장만 바꿀 수 있어요." });
      }
      team.formationTrashDays = days;
      await team.save();
      match = { teamId: team._id };
    } else {
      // 연동한 두 계정의 대형이 한 휴지통에 보이므로 함께 바꾼다
      await User.updateOne({ _id: req.actor.memberId }, { $set: { formationTrashDays: days } });
      await FormationAccount.updateOne({ _id: req.actor.accountId }, { $set: { formationTrashDays: days } });
      match = { ownerId: { $in: req.actor.ids.map(toObjectId) }, teamId: null };
    }
    // 집계 파이프라인 갱신 (mongoose 9 는 updatePipeline 을 밝혀야 받는다)
    await Choreography.updateMany(
      { ...match, deletedAt: { $ne: null } },
      [{ $set: { purgeAt: { $add: ["$deletedAt", days * DAY_MS] } } }],
      { updatePipeline: true },
    );
    res.json({ days });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "보관 기간을 바꾸지 못했어요." });
  }
});

/** 되살리기 */
router.post("/:id/restore", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res, { trashed: true });
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!canEdit) return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    const count = team
      ? await Choreography.countDocuments({ teamId: team._id, deletedAt: null })
      : await Choreography.countDocuments({ ownerId: choreo.ownerId, teamId: null, deletedAt: null });
    const max = team ? MAX_CHOREOGRAPHIES_PER_TEAM : MAX_PERSONAL_CHOREOGRAPHIES;
    if (count >= max) return res.status(400).json({ message: `대형이 이미 ${max}개라 되살릴 수 없어요.` });
    choreo.deletedAt = null;
    choreo.deletedBy = null;
    choreo.purgeAt = null;
    await choreo.save();
    res.json({ message: "되살렸어요.", teamId: choreo.teamId ? String(choreo.teamId) : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "되살리지 못했어요." });
  }
});

/** 완전 삭제 (휴지통에 있는 것만) */
router.delete("/:id/purge", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res, { trashed: true });
    if (!loaded) return;
    if (!loaded.canEdit) return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    await removeChoreography(loaded.choreo._id);
    res.json({ message: "완전히 지웠어요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "완전히 지우지 못했어요." });
  }
});

router.get("/personal", requireFormationAuth, async (req, res) => {
  try {
    const docs = await findSummaries({ ownerId: { $in: req.actor.ids.map(toObjectId) }, teamId: null });
    const names = await userNameMap(docs.map((d) => d.updatedBy ?? d.createdBy));
    res.json({
      choreographies: docs.map((d) => ({ ...serializeSummary(d, names), shareKey: d.shareKey ?? null, shareUrl: shareUrlOf(d) })),
      canEdit: true,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "개인 대형 목록을 불러오지 못했어요." });
  }
});

router.post("/personal", requireFormationAuth, async (req, res) => {
  try {
    const count = await Choreography.countDocuments({ ownerId: req.actor.id, teamId: null, deletedAt: null });
    if (count >= MAX_PERSONAL_CHOREOGRAPHIES) {
      return res.status(400).json({ message: `개인 대형은 ${MAX_PERSONAL_CHOREOGRAPHIES}개까지 만들 수 있어요.` });
    }
    const cleaned = cleanChoreographyPayload(req.body, null);
    if (!cleaned.ok) return res.status(400).json({ message: cleaned.message });
    const doc = await Choreography.create({
      ...cleaned.value,
      audioAssetId: null,
      teamId: null,
      ownerId: req.actor.id,
      createdBy: req.actor.authorId,
      updatedBy: req.actor.authorId,
    });
    res.status(201).json({ choreography: serializeFull(doc, true) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형을 만들지 못했어요." });
  }
});

/* ───────── 개인 대형 링크 공유 켜기 · 끄기 (주인만) ───────── */
/** 공유한 대형을 웹에서 여는 주소. 앱은 웹 주소를 모르므로 서버가 만들어 준다 */
function shareUrlOf(choreo) {
  const web = (process.env.CLIENT_URL || "").trim().replace(/\/$/, "");
  return choreo.shareKey && web ? `${web}/formation/me/${choreo._id}?key=${encodeURIComponent(choreo.shareKey)}` : null;
}

router.put("/:id/share", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, owner } = loaded;
    if (choreo.teamId || !owner) {
      return res.status(403).json({ message: "내 개인 대형만 공유할 수 있어요." });
    }
    const enabled = Boolean(req.body?.enabled);
    choreo.shareKey = enabled ? choreo.shareKey || crypto.randomBytes(12).toString("base64url") : null;
    await choreo.save();
    res.json({ shareKey: choreo.shareKey, shareUrl: shareUrlOf(choreo) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "공유 설정을 바꾸지 못했어요." });
  }
});

/* ───────── 복사: 개인 → 내 팀, 팀(또는 공유받은 개인) → 내 개인 ───────── */
router.post("/:id/copy", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo } = loaded;
    const source = snapshotOf(choreo);
    const targetTeamId = req.body?.teamId ? String(req.body.teamId) : null;
    let team = null;
    if (targetTeamId) {
      team = await loadTeamForMember(req, res, targetTeamId);
      if (!team) return;
      if (!canEditChoreography(team, req.actor.memberId)) {
        return res.status(403).json({ message: "그 팀 대형을 편집할 권한이 없어요." });
      }
      const count = await Choreography.countDocuments({ teamId: team._id, deletedAt: null });
      if (count >= MAX_CHOREOGRAPHIES_PER_TEAM) {
        return res.status(400).json({ message: `대형은 팀당 ${MAX_CHOREOGRAPHIES_PER_TEAM}개까지 만들 수 있어요.` });
      }
    } else {
      const count = await Choreography.countDocuments({ ownerId: req.actor.id, teamId: null, deletedAt: null });
      if (count >= MAX_PERSONAL_CHOREOGRAPHIES) {
        return res.status(400).json({ message: `개인 대형은 ${MAX_PERSONAL_CHOREOGRAPHIES}개까지 만들 수 있어요.` });
      }
    }
    // 새 이름을 주면 그 이름으로 (예: "… 복사본")
    const named = typeof req.body?.title === "string" && req.body.title.trim() ? { ...source, title: req.body.title } : source;
    const cleaned = cleanChoreographyPayload(named, team);
    if (!cleaned.ok) return res.status(400).json({ message: cleaned.message });
    const doc = await Choreography.create({
      ...cleaned.value,
      audioAssetId: null,
      teamId: team ? team._id : null,
      ownerId: team ? null : req.actor.id,
      createdBy: req.actor.authorId,
      updatedBy: req.actor.authorId,
    });
    // 붙어 있던 음원도 새 대형 몫으로 한 벌 복사
    const audioAssetId = await copyAudioFor(source.audioAssetId, choreo, doc, req.actor.authorId);
    if (audioAssetId) {
      doc.audioAssetId = audioAssetId;
      await doc.save();
    }
    res.status(201).json({ choreography: serializeFull(doc, true) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "복사하지 못했어요." });
  }
});

/* ───────── 안무 하나 ───────── */
router.get("/:id", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, canEdit, owner } = loaded;
    res.json({
      choreography: serializeFull(choreo, owner),
      canEdit,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형을 불러오지 못했어요." });
  }
});

/* ───────── 저장 (version 이 맞을 때만) ───────── */
router.put("/:id", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!canEdit) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    const baseVersion = Number(req.body?.version);
    if (!Number.isInteger(baseVersion)) {
      return res.status(400).json({ message: "버전 정보가 없어요." });
    }
    const cleaned = cleanChoreographyPayload(req.body, team);
    if (!cleaned.ok) return res.status(400).json({ message: cleaned.message });

    const audioAssetId = await resolveAudioAssetId(req.body?.audioAssetId, choreo);
    const updated = await Choreography.findOneAndUpdate(
      { _id: choreo._id, version: baseVersion },
      {
        $set: { ...cleaned.value, audioAssetId, updatedBy: req.actor.authorId },
        $inc: { version: 1 },
      },
      { new: true },
    );
    if (!updated) {
      return res.status(409).json({
        message: "다른 사람이 먼저 수정했어요.",
        latestVersion: choreo.version,
      });
    }
    // 백업이 실패해도 저장은 된 것이므로 응답은 그대로
    try {
      await maybeAutoBackup(choreo, req.actor.authorId);
    } catch (backupErr) {
      console.error(backupErr);
    }
    res.json({ version: updated.version, updatedAt: updated.updatedAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "저장하지 못했어요." });
  }
});

/* ───────── 삭제 ───────── */
router.delete("/:id", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!canEdit) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    // 바로 지우지 않고 휴지통으로 (보관 기간이 지나면 완전 삭제)
    const days = await trashDaysFor(choreo, team);
    const now = new Date();
    choreo.deletedAt = now;
    choreo.deletedBy = req.actor.authorId;
    choreo.purgeAt = new Date(now.getTime() + days * DAY_MS);
    await choreo.save();
    res.json({ message: "휴지통으로 옮겼어요.", purgeAt: choreo.purgeAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "삭제하지 못했어요." });
  }
});

/* ───────── 대형 댓글 ───────── */
function serializeComment(c, authors, actor, canEdit) {
  const mine = isSelf(actor, c.createdBy);
  const author = authors.get(String(c.createdBy));
  return {
    _id: String(c._id),
    formationId: c.formationId,
    text: c.text,
    createdAt: c.createdAt,
    authorId: String(c.createdBy),
    authorName: author ? author.name : LEFT_MEMBER,
    authorAvatarVersion: author?.avatarVersion ?? null,
    mine,
    canDelete: mine || canEdit,
  };
}

router.get("/:id/comments", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, canEdit } = loaded;
    const all = await FormationComment.find({ choreographyId: choreo._id }).sort({ createdAt: 1 }).lean();
    const comments = await visibleTo(req.actor, all);
    const names = await authorMap(comments.map((c) => c.createdBy));

    res.json({ comments: comments.map((c) => serializeComment(c, names, req.actor, canEdit)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "댓글을 불러오지 못했어요." });
  }
});

router.post("/:id/comments", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    const formationId = String(req.body?.formationId ?? "");
    if (!(choreo.formations || []).some((f) => f?.id === formationId)) {
      return res.status(404).json({ message: "대형을 찾을 수 없어요. 저장된 뒤에 다시 남겨 주세요." });
    }
    const text = cleanMultiline(req.body?.text, COMMENT_TEXT_MAX);
    if (!text) return res.status(400).json({ message: "내용을 적어 주세요." });
    if (hasBadWords(text)) {
      return res.status(400).json({ message: "댓글에 쓸 수 없는 표현이 있어요. 고쳐서 다시 남겨 주세요." });
    }
    if (await isMuted(req.actor, choreo.ownerId)) {
      return res.status(403).json({ message: "이 대형에는 댓글을 남길 수 없어요." });
    }
    const count = await FormationComment.countDocuments({ choreographyId: choreo._id });
    if (count >= COMMENT_MAX_PER_CHOREO) {
      return res.status(400).json({ message: "댓글이 너무 많아요. 안 쓰는 댓글을 지워 주세요." });
    }
    const comment = await FormationComment.create({
      choreographyId: choreo._id,
      teamId: choreo.teamId,
      formationId,
      text,
      createdBy: req.actor.authorId,
    });
    const names = await authorMap([req.actor.authorId]);
    res
      .status(201)
      .json({ comment: serializeComment(comment.toObject(), names, req.actor, canEdit) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "댓글을 남기지 못했어요." });
  }
});

router.delete("/:id/comments/:commentId", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!isValidId(req.params.commentId)) return res.status(404).json({ message: "댓글을 찾을 수 없어요." });
    const comment = await FormationComment.findOne({ _id: req.params.commentId, choreographyId: choreo._id });
    if (!comment) return res.status(404).json({ message: "댓글을 찾을 수 없어요." });
    if (!isSelf(req.actor, comment.createdBy) && !canEdit) {
      return res.status(403).json({ message: "내가 쓴 댓글만 지울 수 있어요." });
    }
    await comment.deleteOne();
    res.json({ message: "지웠어요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "댓글을 지우지 못했어요." });
  }
});

/** 신고 · 차단할 댓글. 볼 수 있는 대형에 있고 남이 쓴 것만. 아니면 답하고 null */
async function loadOthersComment(req, res) {
  const loaded = await loadChoreographyForMember(req, res);
  if (!loaded) return null;
  const { commentId } = req.params;
  const comment =
    isValidId(commentId) && (await FormationComment.findOne({ _id: commentId, choreographyId: loaded.choreo._id }).lean());
  if (!comment) {
    res.status(404).json({ message: "댓글을 찾을 수 없어요." });
    return null;
  }
  if (isSelf(req.actor, comment.createdBy)) {
    res.status(400).json({ message: "내가 쓴 댓글이에요." });
    return null;
  }
  return comment;
}

router.post("/:id/comments/:commentId/report", requireFormationAuth, reportLimiter, async (req, res) => {
  try {
    const comment = await loadOthersComment(req, res);
    if (!comment) return;
    await reportComment(req.actor, comment);
    res.json({ message: "신고했어요. 이 댓글은 더 이상 보이지 않아요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "신고하지 못했어요." });
  }
});

router.post("/:id/comments/:commentId/block", requireFormationAuth, async (req, res) => {
  try {
    const comment = await loadOthersComment(req, res);
    if (!comment) return;
    await block(req.actor.authorId, comment.createdBy);
    res.json({ message: "차단했어요. 이 사람이 쓴 댓글은 더 이상 보이지 않아요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "차단하지 못했어요." });
  }
});

/* ───────── 백업 목록 ───────── */
router.get("/:id/backups", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const backups = await ChoreographyBackup.find({ choreographyId: loaded.choreo._id })
      .sort({ createdAt: -1 })
      .select("kind label createdAt createdBy snapshot.title snapshot.dancers.id snapshot.formations.id")
      .lean();
    const names = await userNameMap(backups.map((b) => b.createdBy));
    res.json({ backups: backups.map((b) => serializeBackup(b, names)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "백업 목록을 불러오지 못했어요." });
  }
});

/* ───────── 지금 버전 저장 (이름 붙여 보관) ───────── */
router.post("/:id/backups", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!canEdit) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    const count = await ChoreographyBackup.countDocuments({ choreographyId: choreo._id, kind: "manual" });
    if (count >= MANUAL_BACKUP_MAX) {
      return res
        .status(400)
        .json({ message: `저장한 버전은 ${MANUAL_BACKUP_MAX}개까지예요. 안 쓰는 버전을 지워 주세요.` });
    }
    const label = String(req.body?.label ?? "").trim().slice(0, BACKUP_LABEL_MAX);
    const backup = await ChoreographyBackup.create({
      choreographyId: choreo._id,
      teamId: choreo.teamId,
      kind: "manual",
      label,
      version: choreo.version,
      snapshot: snapshotOf(choreo),
      createdBy: req.actor.authorId,
    });
    const names = await userNameMap([req.actor.authorId]);
    res.status(201).json({ backup: serializeBackup(backup.toObject(), names) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "버전을 저장하지 못했어요." });
  }
});

/* ───────── 저장한 버전 지우기 ───────── */
router.delete("/:id/backups/:backupId", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!canEdit) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    if (!isValidId(req.params.backupId)) return res.status(404).json({ message: "백업을 찾을 수 없어요." });
    await ChoreographyBackup.deleteOne({ _id: req.params.backupId, choreographyId: choreo._id });
    res.json({ message: "지웠어요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "지우지 못했어요." });
  }
});

/* ───────── 이 시점으로 되돌리기 (지금 모습은 자동 백업으로 남긴다) ───────── */
router.post("/:id/backups/:backupId/restore", requireFormationAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team, canEdit } = loaded;
    if (!canEdit) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    if (!isValidId(req.params.backupId)) return res.status(404).json({ message: "백업을 찾을 수 없어요." });
    const backup = await ChoreographyBackup.findOne({
      _id: req.params.backupId,
      choreographyId: choreo._id,
    }).lean();
    if (!backup) return res.status(404).json({ message: "백업을 찾을 수 없어요." });

    const baseVersion = Number(req.body?.version);
    if (!Number.isInteger(baseVersion)) return res.status(400).json({ message: "버전 정보가 없어요." });
    // 버전이 이미 어긋났으면 '되돌리기 전' 백업도 남기지 않는다
    if (choreo.version !== baseVersion) {
      return res.status(409).json({ message: "다른 사람이 먼저 수정했어요.", latestVersion: choreo.version });
    }

    // 예전 데이터라도 지금 규칙으로 한 번 더 정리해서 넣는다
    const cleaned = cleanChoreographyPayload(backup.snapshot, team);
    if (!cleaned.ok) return res.status(400).json({ message: "이 백업은 되돌릴 수 없어요." });
    const audioAssetId = await resolveAudioAssetId(backup.snapshot?.audioAssetId, choreo);

    await writeAutoBackup(choreo, req.actor.authorId, "되돌리기 전");
    const updated = await Choreography.findOneAndUpdate(
      { _id: choreo._id, version: baseVersion },
      {
        $set: { ...cleaned.value, audioAssetId, updatedBy: req.actor.authorId },
        $inc: { version: 1 },
      },
      { new: true },
    );
    if (!updated) {
      return res.status(409).json({ message: "다른 사람이 먼저 수정했어요.", latestVersion: choreo.version });
    }
    res.json({ choreography: serializeFull(updated) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "되돌리지 못했어요." });
  }
});

module.exports = router;
