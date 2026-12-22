import { useQuery } from "@tanstack/react-query";
import apiClient, { serverUrl } from "../../api/apiClient";
import { formatDateKey, normalizeDateKey } from "../ClubRoom/Team/teamCalendarUtils";

export const UNSET_PLACE = "미확정";

export const isUnsetPlace = (place) => {
  const value = String(place ?? "").trim();
  return !value || value === UNSET_PLACE;
};

/**
 * 모든 팀의 연습 목록 (관리자 홈 · 팀 관리 배지 · 연습실 예약이 한 번 받은 것을 함께 쓴다).
 * 팀이 직접 장소를 정하기도 하므로 화면에 들어오거나 돌아올 때마다 다시 확인한다.
 */
export const adminPracticesQuery = {
  queryKey: ["admin", "practices"],
  queryFn: async () => (await apiClient.get("/api/team/admin/practices")).data,
  staleTime: 0,
};

export const useAdminPractices = () =>
  useQuery({ ...adminPracticesQuery, enabled: Boolean(serverUrl), refetchInterval: 5 * 60_000 });

/** 연습실을 아직 못 정한 다가오는 연습 수 */
export const countUnsetPractices = (practices, todayKey = formatDateKey(new Date())) =>
  practices.filter((practice) => {
    const key = normalizeDateKey(practice.date);
    return key && key >= todayKey && !practice.teamDeleted && isUnsetPlace(practice.place);
  }).length;
