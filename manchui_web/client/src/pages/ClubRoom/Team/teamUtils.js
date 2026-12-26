import { t } from "./Formation/model/i18n.js";

export function isDefaultComment(comment) {
  const c = String(comment ?? "").trim();
  return !c || c === "작성해 주세요.";
}

export function getMemberDisplayName(member) {
  return (
    member?.username || member?.Identification || member?.email || t("이름 없음")
  );
}

export function normalizeCoLeaderIds(team) {
  return (Array.isArray(team?.coLeaderIds) ? team.coLeaderIds : [])
    .map((id) => String(id))
    .filter(Boolean);
}

export function isMainTeamLeader(team, userId) {
  if (!team || !userId) return false;
  return String(team.leaderId) === String(userId);
}

export function isCoTeamLeader(team, userId) {
  if (!team || !userId) return false;
  return normalizeCoLeaderIds(team).includes(String(userId));
}

/** 곡장 또는 부곡장 */
export function isTeamLeader(team, userId) {
  return isMainTeamLeader(team, userId) || isCoTeamLeader(team, userId);
}

export function getTeamLeaderIds(team) {
  const ids = [];
  if (team?.leaderId) ids.push(String(team.leaderId));
  for (const id of normalizeCoLeaderIds(team)) {
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

export function isTeamMember(team, userId) {
  if (!team || !userId) return false;
  const members = Array.isArray(team.members) ? team.members : [];
  return members.some((member) => String(member?._id ?? member) === String(userId));
}

/** 초대 값이 있어야 들어올 수 있다. 팀 번호는 다른 공유 주소에도 보인다 */
export function getTeamInviteUrl(teamId, inviteCode) {
  if (!teamId || !inviteCode) return "";
  return `${window.location.origin}/club/team/join/${teamId}/${inviteCode}`;
}

/** getInviteCode: useTeamInviteCode 가 준 것 */
export async function shareTeamInvite(teamName, teamId, getInviteCode, modal) {
  const inviteCode = await getInviteCode().catch(() => "");
  if (!inviteCode) {
    await modal("초대 링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    return;
  }
  const url = getTeamInviteUrl(teamId, inviteCode);
  const shareData = {
    title: `${teamName} 팀 초대`,
    text: `${teamName} 팀에 초대되었습니다. 링크에서 가입해 주세요.`,
    url,
  };

  if (
    typeof navigator.share === "function" &&
    (!navigator.canShare || navigator.canShare(shareData))
  ) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    await modal("초대 링크가 복사되었습니다.");
  } catch {
    await modal(`아래 링크를 복사해 보내 주세요.\n\n${url}`);
  }
}

/** 팀 전체 연습 일정 공유 페이지 (로그인 없이 열람) */
export function getTeamPracticeShareUrl(teamId) {
  if (!teamId) return "";
  return `${window.location.origin}/club/practice/share/${teamId}`;
}

export async function shareTeamPracticeSchedule(teamName, teamId, modal) {
  const url = getTeamPracticeShareUrl(teamId);
  const shareData = {
    title: `${teamName} 연습 일정`,
    text: `${teamName} 연습 일정이에요.`,
    url,
  };
  if (
    typeof navigator.share === "function" &&
    (!navigator.canShare || navigator.canShare(shareData))
  ) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    await modal("연습 일정 링크가 복사되었습니다.");
  } catch {
    await modal(`아래 링크를 복사해 보내 주세요.\n\n${url}`);
  }
}
