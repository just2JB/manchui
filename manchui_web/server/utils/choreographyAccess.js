const Team = require("../models/Team");
const User = require("../models/User");
const { isSelf } = require("./formationActor");
const { canEditChoreography, isTeamMember } = require("./choreography");

/**
 * 안무 하나에 대한 권한.
 *  팀 대형: 팀원이면 보기, 편집 정책에 맞으면 편집
 *  개인 대형: 주인은 보기 · 편집, 공유 키(key)가 맞으면 보기만
 *  임원진: 관리용으로 어떤 대형이든 보기만 (만취 계정으로 로그인했을 때만)
 * actor: 부른 사람 (formationActor.js)
 * @returns {Promise<{ team: object|null, canView: boolean, canEdit: boolean, owner: boolean }>}
 */
async function choreographyAccess(choreo, actor, key = "") {
  if (!choreo.teamId) {
    const owner = isSelf(actor, choreo.ownerId);
    const shared =
      Boolean(choreo.shareKey) && typeof key === "string" && key.length > 0 && key === choreo.shareKey;
    if (!owner && !shared && (await isExecutive(actor))) {
      return { team: null, canView: true, canEdit: false, owner: false };
    }
    return { team: null, canView: owner || shared, canEdit: owner, owner };
  }
  const team = await Team.findById(choreo.teamId);
  if (!team || !isTeamMember(team, actor.memberId)) {
    return { team, canView: Boolean(team) && (await isExecutive(actor)), canEdit: false, owner: false };
  }
  return { team, canView: true, canEdit: canEditChoreography(team, actor.memberId), owner: false };
}

/** 임원진인지 (관리자 페이지와 같은 기준) */
async function isExecutive(actor) {
  if (actor.kind !== "user") return false;
  const user = await User.findById(actor.memberId).select("position").lean();
  return user?.position === "임원진";
}

module.exports = { choreographyAccess, isExecutive };
