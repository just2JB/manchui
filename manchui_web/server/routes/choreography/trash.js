/** 휴지통: 보기 · 보관 기간 · 되살리기 · 완전 삭제. 휴지통으로 옮기는 것은 DELETE /:id (doc.js) */
const express = require("express");
const Choreography = require("../../models/Choreography");
const FormationAccount = require("../../models/FormationAccount");
const User = require("../../models/User");
const { HttpError, handle } = require("../../utils/http");
const { isTeamLeader } = require("../../utils/teamRoles");
const { canEditChoreography, choreographyFor, teamForLeader, teamsOf, toId } = require("../../utils/formation/access");
const { userNameMap } = require("../../utils/formation/lists");
const { assertRoomToRestore } = require("../../utils/formation/quota");
const { removeChoreography } = require("../../utils/formation/remove");
const { TRASH_DAYS, applyTrashDays, cleanTrashDays, personalTrashDays, purgeExpired } = require("../../utils/formation/trash");

const router = express.Router();

const findTrashed = (match) =>
  Choreography.find({ ...match, deletedAt: { $ne: null } })
    .select("title teamId ownerId dancers.id formations.id deletedAt deletedBy purgeAt")
    .sort({ deletedAt: -1 })
    .lean();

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
router.get("/trash", handle("휴지통을 불러오지 못했어요.", async (req, res) => {
  await purgeExpired();
  const [days, teams] = await Promise.all([personalTrashDays(req.actor.id), teamsOf(req.actor)]);
  const editable = teams.filter((t) => canEditChoreography(t, req.actor.memberId));
  const [mine, teamDocs] = await Promise.all([
    findTrashed({ ownerId: { $in: req.actor.ids }, teamId: null }),
    editable.length ? findTrashed({ teamId: { $in: editable.map((t) => t._id) } }) : [],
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
}));

/** 보관 기간 바꾸기: teamId 없으면 내 휴지통, 있으면 그 팀 (곡장 · 부곡장만). 이미 있는 것도 새 기간으로 */
router.put("/trash/days", handle("보관 기간을 바꾸지 못했어요.", async (req, res) => {
  const days = Number(req.body?.days);
  if (!TRASH_DAYS.includes(days)) throw new HttpError(400, "보관 기간은 7 · 14 · 30일 중에서 골라 주세요.");
  if (req.body?.teamId) {
    const team = await teamForLeader(req, req.body.teamId, "팀 휴지통 보관 기간은 곡장 · 부곡장만 바꿀 수 있어요.");
    team.formationTrashDays = days;
    await team.save();
    await applyTrashDays({ teamId: team._id }, days);
  } else {
    // 연동한 두 계정의 대형이 한 휴지통에 보이므로 함께 바꾼다
    await User.updateOne({ _id: req.actor.memberId }, { $set: { formationTrashDays: days } });
    await FormationAccount.updateOne({ _id: req.actor.accountId }, { $set: { formationTrashDays: days } });
    await applyTrashDays({ ownerId: { $in: req.actor.ids.map(toId) }, teamId: null }, days);
  }
  res.json({ days });
}));

router.post("/:id/restore", handle("되살리지 못했어요.", async (req, res) => {
  const { choreo } = await choreographyFor(req, req.params.id, { trashed: true, edit: true });
  await assertRoomToRestore(choreo);
  choreo.set({ deletedAt: null, deletedBy: null, purgeAt: null });
  await choreo.save();
  res.json({ message: "되살렸어요.", teamId: choreo.teamId ? String(choreo.teamId) : null });
}));

/** 완전 삭제 (휴지통에 있는 것만) */
router.delete("/:id/purge", handle("완전히 지우지 못했어요.", async (req, res) => {
  const { choreo } = await choreographyFor(req, req.params.id, { trashed: true, edit: true });
  await removeChoreography(choreo._id);
  res.json({ message: "완전히 지웠어요." });
}));

module.exports = router;
