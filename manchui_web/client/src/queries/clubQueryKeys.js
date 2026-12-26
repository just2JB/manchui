export const clubKeys = {
  all: ["club"],
  teams: (userId) => [...clubKeys.all, "teams", userId],
  practices: (userId, teamIdsKey = "") => [
    ...clubKeys.all,
    "practices",
    userId,
    teamIdsKey,
  ],
  /** 팀 한 개: 상세·연습·투표. ["club","team",id] 로 한 번에 무효화 */
  team: (teamId) => [...clubKeys.all, "team", String(teamId)],
  teamPractices: (teamId) => [...clubKeys.team(teamId), "practices"],
  teamPolls: (teamId) => [...clubKeys.team(teamId), "polls"],
  /** 초대 링크에 넣을 값 (팀원만) */
  teamInvite: (teamId) => [...clubKeys.team(teamId), "invite"],
  /** 받은 초대 링크를 지금 쓸 수 있는지 */
  teamInviteCheck: (teamId, inviteCode) => [...clubKeys.team(teamId), "inviteCheck", inviteCode],
  /** 팀 안무 목록 · 편집 권한 */
  teamChoreographies: (teamId) => [...clubKeys.team(teamId), "choreographies"],
  openPolls: (userId) => [...clubKeys.all, "openPolls", userId],
  reservationsAll: () => [...clubKeys.all, "reservations", "all"],
  reservationsMine: (userId) => [...clubKeys.all, "reservations", "mine", userId],
  nearbyStudios: () => [...clubKeys.all, "nearbyStudios"],
  recommendations: (sort, q) => [
    ...clubKeys.all,
    "recommendations",
    { sort, q },
  ],
  /** 많이 쓴 추천 태그 (recommendations 아래라 같이 무효화된다) */
  recommendTags: () => [...clubKeys.all, "recommendations", "popularTags"],
};

export function teamIdsKey(teams) {
  if (!Array.isArray(teams) || teams.length === 0) return "";
  return teams
    .map((t) => String(t._id))
    .sort()
    .join(",");
}
