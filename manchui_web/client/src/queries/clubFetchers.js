import apiClient, { serverUrl } from "../api/apiClient";
import { enrichPracticesWithTeam } from "../pages/ClubRoom/Home/clubHomeUtils";
import { parseMineResponse } from "../pages/ClubRoom/Reservation/reservationMine";
import { toVisibleTeamColor } from "../pages/ClubRoom/Team/teamColorPresets";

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

export async function fetchPracticesForTeams(teams) {
  if (!Array.isArray(teams) || teams.length === 0) return [];

  const practiceResponses = await Promise.all(
    teams.map((team) =>
      apiClient
        .get(`/api/practice/teamPractice/${team._id}`, {
          withCredentials: true,
        })
        .then((res) => ({
          team,
          list: Array.isArray(res.data?.teamPractice)
            ? res.data.teamPractice
            : [],
        }))
        .catch(() => ({ team, list: [] })),
    ),
  );

  let practices = practiceResponses.flatMap(({ team, list }) =>
    list.map((practice) => ({
      ...practice,
      teamId: String(team._id),
      teamName: team.name,
      teamColor: toVisibleTeamColor(team.teamColor),
    })),
  );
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


/** 팀 상세. 없는 팀이면 null */
/** 팀 한 개: { team, memberSchedules }. 없는 팀이면 null */
export async function fetchTeamDetail(teamId) {
  try {
    const res = await apiClient.get(`/api/team/${teamId}`);
    const team = res.data?.team ?? null;
    if (!team) return null;
    return {
      team,
      memberSchedules: Array.isArray(res.data?.memberSchedules)
        ? res.data.memberSchedules
        : [],
    };
  } catch (error) {
    if (error.response?.status === 404) return null;
    throw error;
  }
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
