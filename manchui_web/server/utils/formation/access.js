/** 팀과 대형을 누가 볼 수 있고 고칠 수 있는지. 안 되면 HttpError 를 던진다 (req 는 requireFormationAuth 를 지난 요청) */
const mongoose = require("mongoose");
const Team = require("../../models/Team");
const Choreography = require("../../models/Choreography");
const { HttpError } = require("../http");
const { isTeamLeader } = require("../teamRoles");
const { isSelf } = require("./actor");

/** 대형 편집 권한: leaders(곡장·부곡장만) / members(팀원 모두) */
const EDIT_POLICIES = ["leaders", "members"];
const NO_EDIT = "대형을 편집할 권한이 없어요.";

const isId = (id) => mongoose.Types.ObjectId.isValid(String(id ?? ""));
const toId = (id) => new mongoose.Types.ObjectId(String(id));

function isTeamMember(team, userId) {
  if (!team || !userId) return false;
  return (team.members || []).some((m) => String(m) === String(userId));
}

function editPolicyOf(team) {
  return EDIT_POLICIES.includes(team?.formationEditPolicy) ? team.formationEditPolicy : "leaders";
}

function canEditChoreography(team, userId) {
  if (!isTeamMember(team, userId)) return false;
  if (isTeamLeader(team, userId)) return true;
  return editPolicyOf(team) === "members";
}

/** 팀원일 때만 그 팀 */
async function teamForMember(req, teamId) {
  const team = isId(teamId) ? await Team.findById(String(teamId)) : null;
  if (!team) throw new HttpError(404, "팀을 찾을 수 없습니다.");
  if (!isTeamMember(team, req.actor.memberId)) throw new HttpError(403, "팀원만 볼 수 있어요.");
  return team;
}

/** 그 팀 대형을 고칠 수 있을 때만 그 팀 */
async function teamForEditor(req, teamId, refusal = NO_EDIT) {
  const team = await teamForMember(req, teamId);
  if (!canEditChoreography(team, req.actor.memberId)) throw new HttpError(403, refusal);
  return team;
}

/** 곡장 · 부곡장일 때만 그 팀 */
async function teamForLeader(req, teamId, refusal) {
  const team = await teamForMember(req, teamId);
  if (!isTeamLeader(team, req.actor.memberId)) throw new HttpError(403, refusal);
  return team;
}

/** 내가 속한 팀 (만취 계정이 없는 대형 앱 계정은 팀이 없다) */
async function teamsOf(actor) {
  if (!actor.memberId) return [];
  return Team.find({ members: { $in: [toId(actor.memberId), actor.memberId] } }).lean();
}

/**
 * 대형 하나와 이 사람이 할 수 있는 일.
 *  팀 대형: 팀원이면 보고, 편집 정책에 맞으면 고친다 (team 함께)
 *  개인 대형: 주인은 보고 고친다. 공유 키(?key=)가 맞으면 보기만 한다
 *  임원진도 다르지 않다: 팀원이거나 주인일 때만
 * edit: 고칠 수 있을 때만. trashed: 휴지통에 있는 대형만 (평소에는 휴지통에 없는 대형만)
 * @returns {Promise<{ choreo: object, team: object|null, canEdit: boolean, owner: boolean }>}
 */
async function choreographyFor(req, id, { edit = false, trashed = false } = {}) {
  const choreo = isId(id) ? await Choreography.findById(String(id)) : null;
  if (!choreo || Boolean(choreo.deletedAt) !== trashed) {
    throw new HttpError(404, trashed ? "휴지통에 없는 대형이에요." : "대형을 찾을 수 없어요.");
  }
  const team = choreo.teamId ? await teamForMember(req, choreo.teamId) : null;
  const owner = !team && isSelf(req.actor, choreo.ownerId);
  const shared = !team && Boolean(choreo.shareKey) && req.query.key === choreo.shareKey;
  // 볼 수 없는 개인 대형은 있는지조차 알리지 않는다
  if (!team && !owner && !shared) throw new HttpError(404, "대형을 찾을 수 없어요.");
  const canEdit = team ? canEditChoreography(team, req.actor.memberId) : owner;
  if (edit && !canEdit) throw new HttpError(403, NO_EDIT);
  return { choreo, team, canEdit, owner };
}

module.exports = {
  EDIT_POLICIES,
  isId,
  toId,
  editPolicyOf,
  canEditChoreography,
  teamForMember,
  teamForEditor,
  teamForLeader,
  teamsOf,
  choreographyFor,
};
