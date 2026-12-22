import { useQuery } from "@tanstack/react-query";
import apiClient, { serverUrl } from "../../api/apiClient";
import { formatDateKey, normalizeDateKey } from "../ClubRoom/Team/teamCalendarUtils";

export const UNSET_PLACE = "미확정";

export const isUnsetPlace = (place) => {
  const value = String(place ?? "").trim();
  return !value || value === UNSET_PLACE;
};

/**
 * 모든 팀의 연습 목록 (관리자 홈 · 연습실 예약이 한 번 받은 것을 함께 쓴다).
 * 팀이 직접 장소를 정하기도 하므로 화면에 들어오거나 돌아올 때마다 다시 확인한다.
 */
export const adminPracticesQuery = {
  queryKey: ["admin", "practices"],
  queryFn: async () => (await apiClient.get("/api/team/admin/practices")).data,
  staleTime: 0,
};

export const useAdminPractices = () =>
  useQuery({ ...adminPracticesQuery, enabled: Boolean(serverUrl), refetchInterval: 5 * 60_000 });

/**
 * 연습실을 배정할 팀 저장 (임원진 공용). 서버에는 예전 이름(pinnedTeamIds)으로 들어 있다.
 * 메뉴 숫자 · 홈 · 배정 목록이 함께 바뀌게 받아 둔 목록도 고친다.
 */
export async function saveTargetTeams(queryClient, teamIds) {
  const { data } = await apiClient.put("/api/team/admin/pins", { teamIds });
  const saved = Array.isArray(data?.pinnedTeamIds) ? data.pinnedTeamIds : teamIds;
  await queryClient.cancelQueries({ queryKey: adminPracticesQuery.queryKey });
  queryClient.setQueryData(adminPracticesQuery.queryKey, (prev) => (prev ? { ...prev, pinnedTeamIds: saved } : prev));
  return saved;
}

/** 연습실을 아직 못 정한 다가오는 연습 수. 배정하기로 고른 팀만 센다 */
export const countUnsetPractices = (practices, targetTeamIds, todayKey = formatDateKey(new Date())) =>
  practices.filter((practice) => {
    const key = normalizeDateKey(practice.date);
    return key && key >= todayKey && !practice.teamDeleted && targetTeamIds.includes(practice.teamId) && isUnsetPlace(practice.place);
  }).length;
