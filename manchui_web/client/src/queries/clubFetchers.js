import apiClient, { serverUrl } from "../api/apiClient";
import { enrichPracticesWithTeam } from "../pages/ClubRoom/Home/clubHomeUtils";
import { parseMineResponse } from "../pages/ClubRoom/Reservation/reservationMine";

export async function fetchUserTeams(userId) {
  const res = await apiClient.get(`/api/team/user/${userId}`, {
    withCredentials: true,
  });
  return {
    teams: Array.isArray(res.data?.myTeam) ? res.data.myTeam : [],
    activeTeamIds: Array.isArray(res.data?.activeTeam)
      ? res.data.activeTeam.map(String)
      : [],
  };
}

/** 내 팀들의 연습을 한 번에 받아 팀 이름 · 색을 붙인다 */
export async function fetchPracticesForTeams(teams) {
  if (!Array.isArray(teams) || teams.length === 0) return [];

  const res = await apiClient.get("/api/practice/mine", {
    withCredentials: true,
  });
  const teamIds = new Set(teams.map((team) => String(team._id)));
  const practices = (
    Array.isArray(res.data?.practices) ? res.data.practices : []
  ).filter((practice) => teamIds.has(String(practice.teamId)));
  return enrichPracticesWithTeam(practices, teams);
}

export async function fetchAllReservations() {
  if (!serverUrl) return [];
  const res = await apiClient.get("/api/reservation");
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchMyReservations() {
  if (!serverUrl) {
    return { reservations: [], quota: parseMineResponse(null).quota };
  }
  const res = await apiClient.get("/api/reservation/mine", {
    withCredentials: true,
  });
  return parseMineResponse(res.data);
}

export async function fetchRecommendationsPage({
  sort,
  q,
  skip = 0,
  limit = 16,
  signal,
}) {
  if (!serverUrl) {
    return { items: [], hasMore: false };
  }
  const p = new URLSearchParams();
  p.set("sort", sort);
  if (q) p.set("q", q);
  p.set("limit", String(limit));
  p.set("skip", String(skip));
  const res = await apiClient.get(`/api/recommendations?${p}`, {
    // 검색어가 바뀌면 이전 요청은 끊는다
    signal,
    withCredentials: true,
  });
  return {
    items: Array.isArray(res.data?.items) ? res.data.items : [],
    hasMore: Boolean(res.data?.hasMore),
  };
}


/** 팀 한 개: { team }. 없는 팀이면 null */
export async function fetchTeamDetail(teamId) {
  try {
    const res = await apiClient.get(`/api/team/${teamId}`);
    const team = res.data?.team ?? null;
    return team ? { team } : null;
  } catch (error) {
    if (error.response?.status === 404) return null;
    throw error;
  }
}

/** 초대 링크에 넣을 값. 팀원만 받을 수 있다 */
export async function fetchTeamInviteCode(teamId) {
  const { data } = await apiClient.get(`/api/team/${teamId}/invite`);
  return data.inviteCode;
}

/** 곡장 · 부곡장: 초대 링크를 새로 만든다. 앞서 보낸 링크로는 들어올 수 없게 된다 */
export async function renewTeamInviteCode(teamId) {
  const { data } = await apiClient.post(`/api/team/${teamId}/invite/renew`);
  return data.inviteCode;
}

/** 받은 초대 링크를 지금 쓸 수 있는지 */
export async function checkTeamInvite(teamId, inviteCode) {
  const { data } = await apiClient.get(`/api/team/${teamId}/invite/${encodeURIComponent(inviteCode)}`);
  return Boolean(data.valid);
}

export async function fetchTeamPractices(teamId) {
  const res = await apiClient.get(`/api/practice/teamPractice/${teamId}`);
  return Array.isArray(res.data?.teamPractice) ? res.data.teamPractice : [];
}

/** 많이 쓴 추천 태그 [{ tag, count }] */
export async function fetchPopularRecommendTags() {
  if (!serverUrl) return [];
  const res = await apiClient.get("/api/recommendations/tags/popular?limit=12");
  return Array.isArray(res.data?.tags) ? res.data.tags : [];
}
