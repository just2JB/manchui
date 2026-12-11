const Team = require("../models/Team");
const User = require("../models/User");
const { canEditChoreography, isTeamMember } = require("./choreography");

/**
 * 안무 하나에 대한 권한.
 *  팀 대형: 팀원이면 보기, 편집 정책에 맞으면 편집
 *  개인 대형: 주인은 보기 · 편집, 공유 키(key)가 맞으면 보기만
 *  임원진: 관리용으로 어떤 대형이든 보기만
 * @returns {Promise<{ team: object|null, canView: boolean, canEdit: boolean, owner: boolean }>}
 */
async function choreographyAccess(choreo, userId, key = "") {
  if (!choreo.teamId) {
    const owner = Boolean(choreo.ownerId) && String(choreo.ownerId) === String(userId);
    const shared =
      Boolean(choreo.shareKey) && typeof key === "string" && key.length > 0 && key === choreo.shareKey;
    if (!owner && !shared && (await isExecutive(userId))) {
      return { team: null, canView: true, canEdit: false, owner: false };
    }
    return { team: null, canView: owner || shared, canEdit: owner, owner };
  }
  const team = await Team.findById(choreo.teamId);
  if (!team || !isTeamMember(team, userId)) {
    return { team, canView: Boolean(team) && (await isExecutive(userId)), canEdit: false, owner: false };
  }
  return { team, canView: true, canEdit: canEditChoreography(team, userId), owner: false };
}

/** 임원진인지 (관리자 페이지와 같은 기준) */
async function isExecutive(userId) {
  if (!userId) return false;
  const user = await User.findById(userId).select("position").lean();
  return user?.position === "임원진";
}

module.exports = { choreographyAccess, isExecutive };
