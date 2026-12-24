/** 팀 대형: 목록 · 새로 만들기 · 편집 권한 설정 */
const express = require("express");
const User = require("../../models/User");
const { formationCreateLimiter } = require("../../middleware/rateLimits");
const { HttpError, handle } = require("../../utils/http");
const {
  EDIT_POLICIES,
  canEditChoreography,
  editPolicyOf,
  teamForEditor,
  teamForLeader,
  teamForMember,
  teamsOf,
} = require("../../utils/formation/access");
const { createChoreography, serializeFull } = require("../../utils/formation/document");
const { listSummaries } = require("../../utils/formation/lists");

const router = express.Router();

/** 대형 서비스 홈: 내가 속한 모든 팀의 대형을 한 번에 (팀 이름 · 색 · 편집 권한 함께) */
router.get("/my-teams", handle("팀 대형을 불러오지 못했어요.", async (req, res) => {
  const teams = await teamsOf(req.actor);
  const choreographies = teams.length
    ? await listSummaries({ teamId: { $in: teams.map((t) => t._id) } }, (d) => ({ teamId: String(d.teamId) }))
    : [];
  res.json({
    teams: teams.map((t) => ({
      _id: String(t._id),
      name: t.name,
      teamColor: t.teamColor ?? null,
      canEdit: canEditChoreography(t, req.actor.memberId),
    })),
    choreographies,
  });
}));

router.get("/team/:teamId", handle("대형 목록을 불러오지 못했어요.", async (req, res) => {
  const team = await teamForMember(req, req.params.teamId);
  res.json({
    choreographies: await listSummaries({ teamId: team._id }),
    canEdit: canEditChoreography(team, req.actor.memberId),
    editPolicy: editPolicyOf(team),
  });
}));

router.post("/team/:teamId", formationCreateLimiter, handle("대형을 만들지 못했어요.", async (req, res) => {
  const team = await teamForEditor(req, req.params.teamId);
  res.status(201).json({ choreography: serializeFull(await createChoreography(req.actor, req.body, team)) });
}));

/** 대형 서비스가 쓰는 팀 정보: 이름 · 색 · 팀원 이름 (대형을 만들 때 인원을 채운다) */
router.get("/team/:teamId/info", handle("팀 정보를 불러오지 못했어요.", async (req, res) => {
  const team = await teamForMember(req, req.params.teamId);
  const members = await User.find({ _id: { $in: team.members } }).select("username Identification").lean();
  res.json({
    team: {
      _id: String(team._id),
      name: team.name,
      teamColor: team.teamColor ?? null,
      members: members.map((m) => ({ _id: String(m._id), username: m.username || m.Identification || "" })),
    },
  });
}));

router.put("/team/:teamId/policy", handle("설정을 저장하지 못했어요.", async (req, res) => {
  const team = await teamForLeader(req, req.params.teamId, "곡장·부곡장만 바꿀 수 있어요.");
  const policy = String(req.body?.policy ?? "");
  if (!EDIT_POLICIES.includes(policy)) throw new HttpError(400, "설정 값이 올바르지 않아요.");
  team.formationEditPolicy = policy;
  await team.save();
  res.json({ editPolicy: policy });
}));

module.exports = router;
