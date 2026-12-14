const { normalizeCoLeaderIds } = require("./teamRoles");

/**
 * 팀에서 사람이 빠질 때(팀 나가기 · 계정 삭제 · 지워진 계정 정리) 팀이 어떻게 되는지 정한다.
 * - 빠지는 사람은 팀원 · 부곡장 목록에서 뺀다.
 * - 곡장이 빠지면(또는 곡장이 이미 팀에 없으면) 부곡장 → 없으면 먼저 들어온 팀원이 곡장이 된다.
 * - 남은 팀원이 없으면 remove: true (팀을 지운다).
 * DB 는 건드리지 않는다. applyTeamPlan 으로 문서에 옮긴다.
 */
function planTeamAfterRemoval(team, removeIds) {
  const gone = new Set([...(removeIds ?? [])].map(String));
  const members = (Array.isArray(team?.members) ? team.members : []).filter(
    (member) => member != null && !gone.has(String(member)),
  );
  if (members.length === 0) return { remove: true };

  const memberKeys = new Set(members.map(String));
  let coLeaderIds = normalizeCoLeaderIds(team).filter((id) => !gone.has(id) && memberKeys.has(id));
  const currentLeader = team?.leaderId ? String(team.leaderId) : "";
  let leaderId = currentLeader;
  let handedTo = null;
  if (!currentLeader || gone.has(currentLeader) || !memberKeys.has(currentLeader)) {
    leaderId = coLeaderIds[0] ?? String(members[0]);
    handedTo = leaderId;
    coLeaderIds = coLeaderIds.filter((id) => id !== leaderId);
  }
  const changed =
    members.length !== (team.members?.length ?? 0) ||
    leaderId !== currentLeader ||
    coLeaderIds.join(",") !== normalizeCoLeaderIds(team).join(",");
  return { remove: false, members, leaderId, coLeaderIds, handedTo, changed };
}

function applyTeamPlan(team, plan) {
  team.members = plan.members;
  team.leaderId = plan.leaderId;
  team.coLeaderIds = plan.coLeaderIds;
}

module.exports = { planTeamAfterRemoval, applyTeamPlan };
