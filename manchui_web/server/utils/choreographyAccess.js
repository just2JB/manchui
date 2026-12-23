const Team = require("../models/Team");
const { isSelf } = require("./formationActor");
const { canEditChoreography, isTeamMember } = require("./choreography");

/**
 * 안무 하나에 대한 권한.
 *  팀 대형: 팀원이면 보기, 편집 정책에 맞으면 편집
 *  개인 대형: 주인은 보기 · 편집, 공유 키(key)가 맞으면 보기만
 *  임원진도 다르지 않다: 팀원이거나 주인일 때만
 * actor: 부른 사람 (formationActor.js)
 * @returns {Promise<{ team: object|null, canView: boolean, canEdit: boolean, owner: boolean }>}
 */
async function choreographyAccess(choreo, actor, key = "") {
  if (!choreo.teamId) {
    const owner = isSelf(actor, choreo.ownerId);
    const shared =
      Boolean(choreo.shareKey) && typeof key === "string" && key.length > 0 && key === choreo.shareKey;
    return { team: null, canView: owner || shared, canEdit: owner, owner };
  }
  const team = await Team.findById(choreo.teamId);
  if (!isTeamMember(team, actor.memberId)) return { team, canView: false, canEdit: false, owner: false };
  return { team, canView: true, canEdit: canEditChoreography(team, actor.memberId), owner: false };
}

module.exports = { choreographyAccess };
