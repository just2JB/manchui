/**
 * 팀 안무(대형) API.
 *
 * 보기: 팀원 누구나. 편집: 곡장·부곡장, 그리고 팀 설정이 "팀원 모두"일 때 팀원.
 * 저장은 version 을 맞춰야 한다 (다른 사람이 먼저 저장했으면 409).
 */
const express = require("express");
const mongoose = require("mongoose");
const Choreography = require("../models/Choreography");
const Team = require("../models/Team");
const Asset = require("../models/Asset");
const User = require("../models/User");
const requireAuth = require("../middleware/requireAuth");
const { isTeamLeader } = require("../utils/teamRoles");
const {
  EDIT_POLICIES,
  editPolicyOf,
  canEditChoreography,
  isTeamMember,
  cleanChoreographyPayload,
} = require("../utils/choreography");

const router = express.Router();

const MAX_CHOREOGRAPHIES_PER_TEAM = 100;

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
  if (!isTeamMember(team, req.userId)) {
    res.status(403).json({ message: "팀원만 볼 수 있어요." });
    return null;
  }
  return team;
}

/** 안무와 그 팀을 함께. 팀원이 아니면 응답을 보내고 null */
async function loadChoreographyForMember(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  const choreo = await Choreography.findById(id);
  if (!choreo) {
    res.status(404).json({ message: "대형을 찾을 수 없어요." });
    return null;
  }
  const team = await loadTeamForMember(req, res, choreo.teamId);
  if (!team) return null;
  return { choreo, team };
}

/**
 * 연결할 음원: 같은 팀의, 업로드가 끝난 음원만. 아니면 null (연결 해제).
 * 나중에 음원이 지워져도 저장이 막히지 않도록 오류 대신 null 로 둔다.
 */
async function resolveAudioAssetId(raw, team) {
  if (!raw || !isValidId(raw)) return null;
  const asset = await Asset.findOne({
    _id: raw,
    teamId: team._id,
    kind: "audio",
    status: "ready",
  }).select("_id");
  return asset ? asset._id : null;
}

async function userNameMap(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (unique.length === 0) return new Map();
  const users = await User.find({ _id: { $in: unique } }).select("username Identification").lean();
  return new Map(users.map((u) => [String(u._id), u.username || u.Identification || ""]));
}

function serializeSummary(doc, names) {
  return {
    _id: String(doc._id),
    title: doc.title,
    dancerCount: Array.isArray(doc.dancers) ? doc.dancers.length : 0,
    formationCount: Array.isArray(doc.formations) ? doc.formations.length : 0,
    updatedAt: doc.updatedAt,
    updatedByName: names.get(String(doc.updatedBy ?? doc.createdBy)) || "",
  };
}

function serializeFull(doc) {
  return {
    _id: String(doc._id),
    teamId: String(doc.teamId),
    title: doc.title,
    stage: doc.stage,
    dancers: doc.dancers,
    formations: doc.formations,
    audioAssetId: doc.audioAssetId ? String(doc.audioAssetId) : null,
    bpm: doc.bpm ?? null,
    beatOffsetMs: doc.beatOffsetMs ?? 0,
    version: doc.version,
    updatedAt: doc.updatedAt,
  };
}

/* ───────── 팀 안무 목록 ───────── */
router.get("/team/:teamId", requireAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    const docs = await Choreography.find({ teamId: team._id })
      .select("title dancers.id formations.id updatedAt updatedBy createdBy")
      .sort({ updatedAt: -1 })
      .lean();
    const names = await userNameMap(docs.map((d) => d.updatedBy ?? d.createdBy));
    res.json({
      choreographies: docs.map((d) => serializeSummary(d, names)),
      canEdit: canEditChoreography(team, req.userId),
      editPolicy: editPolicyOf(team),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형 목록을 불러오지 못했어요." });
  }
});

/* ───────── 편집 권한 설정 (곡장·부곡장) ───────── */
router.put("/team/:teamId/policy", requireAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    if (!isTeamLeader(team, req.userId)) {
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
router.post("/team/:teamId", requireAuth, async (req, res) => {
  try {
    const team = await loadTeamForMember(req, res, req.params.teamId);
    if (!team) return;
    if (!canEditChoreography(team, req.userId)) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    const count = await Choreography.countDocuments({ teamId: team._id });
    if (count >= MAX_CHOREOGRAPHIES_PER_TEAM) {
      return res
        .status(400)
        .json({ message: `대형은 팀당 ${MAX_CHOREOGRAPHIES_PER_TEAM}개까지 만들 수 있어요.` });
    }
    const cleaned = cleanChoreographyPayload(req.body, team);
    if (!cleaned.ok) return res.status(400).json({ message: cleaned.message });
    const doc = await Choreography.create({
      ...cleaned.value,
      audioAssetId: await resolveAudioAssetId(req.body?.audioAssetId, team),
      teamId: team._id,
      createdBy: req.userId,
      updatedBy: req.userId,
    });
    res.status(201).json({ choreography: serializeFull(doc) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형을 만들지 못했어요." });
  }
});

/* ───────── 안무 하나 ───────── */
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team } = loaded;
    res.json({
      choreography: serializeFull(choreo),
      canEdit: canEditChoreography(team, req.userId),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "대형을 불러오지 못했어요." });
  }
});

/* ───────── 저장 (version 이 맞을 때만) ───────── */
router.put("/:id", requireAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team } = loaded;
    if (!canEditChoreography(team, req.userId)) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    const baseVersion = Number(req.body?.version);
    if (!Number.isInteger(baseVersion)) {
      return res.status(400).json({ message: "버전 정보가 없어요." });
    }
    const cleaned = cleanChoreographyPayload(req.body, team);
    if (!cleaned.ok) return res.status(400).json({ message: cleaned.message });

    const audioAssetId = await resolveAudioAssetId(req.body?.audioAssetId, team);
    const updated = await Choreography.findOneAndUpdate(
      { _id: choreo._id, version: baseVersion },
      {
        $set: { ...cleaned.value, audioAssetId, updatedBy: req.userId },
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
    res.json({ version: updated.version, updatedAt: updated.updatedAt });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "저장하지 못했어요." });
  }
});

/* ───────── 삭제 ───────── */
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const loaded = await loadChoreographyForMember(req, res);
    if (!loaded) return;
    const { choreo, team } = loaded;
    if (!canEditChoreography(team, req.userId)) {
      return res.status(403).json({ message: "대형을 편집할 권한이 없어요." });
    }
    await Choreography.deleteOne({ _id: choreo._id });
    res.json({ message: "삭제했어요." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "삭제하지 못했어요." });
  }
});

module.exports = router;
