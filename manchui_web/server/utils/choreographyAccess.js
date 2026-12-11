const Team = require("../models/Team");
const { canEditChoreography, isTeamMember } = require("./choreography");

/**
 * 안무 하나에 대한 권한.
 *  팀 대형: 팀원이면 보기, 편집 정책에 맞으면 편집
 *  개인 대형: 주인은 보기 · 편집, 공유 키(key)가 맞으면 보기만
 * @returns {Promise<{ team: object|null, canView: boolean, canEdit: boolean, owner: boolean }>}
 */
async function choreographyAccess(choreo, userId, key = "") {
  if (!choreo.teamId) {
    const owner = Boolean(choreo.ownerId) && String(choreo.ownerId) === String(userId);
    const shared =
      Boolean(choreo.shareKey) && typeof key === "string" && key.length > 0 && key === choreo.shareKey;
    return { team: null, canView: owner || shared, canEdit: owner, owner };
  }
  const team = await Team.findById(choreo.teamId);
  if (!team || !isTeamMember(team, userId)) return { team, canView: false, canEdit: false, owner: false };
  return { team, canView: true, canEdit: canEditChoreography(team, userId), owner: false };
}

module.exports = { choreographyAccess };
