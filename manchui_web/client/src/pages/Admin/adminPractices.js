import { useQuery } from "@tanstack/react-query";
import apiClient, { serverUrl } from "../../api/apiClient";
import { formatDateKey, normalizeDateKey } from "../ClubRoom/Team/teamCalendarUtils";
import { parsePracticeHourRange } from "../ClubRoom/Team/practiceAvailabilityUtils";
import { toVisibleTeamColor } from "../ClubRoom/Team/teamColorPresets";
import { periodParams } from "./adminPracticeModel.js";

export { UNSET_PLACE, isUnsetPlace } from "./adminPracticeModel.js";

/** 관리자 연습 캐시 모두 (기간별 목록 + 메뉴 숫자). 다시 받을 때는 이 앞부분으로 한꺼번에 */
export const ADMIN_PRACTICES_KEY = ["admin", "practices"];
const LISTS_KEY = [...ADMIN_PRACTICES_KEY, "list"];
const SUMMARY_KEY = [...ADMIN_PRACTICES_KEY, "summary"];

/**
 * 기간 안의 모든 팀 연습 ({ from, to }: YYYY-MM-DD, 그날 포함).
 * 관리자 홈 · 연습실 배정은 오늘부터를 함께 쓰고, 기록은 고른 기간만 따로 받는다.
 * 팀이 직접 장소를 정하기도 하므로 화면에 들어오거나 돌아올 때마다 다시 확인한다.
 */
export const adminPracticesQuery = (period) => {
  const params = periodParams(period);
  return {
    queryKey: [...LISTS_KEY, params],
    queryFn: async () => (await apiClient.get("/api/team/admin/practices", { params })).data,
    staleTime: 0,
  };
};

/** 다가오는 연습: 오늘(이 기기 날짜)부터 */
export const upcomingPracticesQuery = (todayKey = formatDateKey(new Date())) =>
  adminPracticesQuery({ from: todayKey });

export const useAdminPractices = (period, options) =>
  useQuery({ ...adminPracticesQuery(period), enabled: Boolean(serverUrl), ...options });

/** 메뉴 숫자: 연습실을 아직 못 정한 다가오는 연습 수 (서버가 세어 숫자만 준다) */
export const useAdminPracticeSummary = () =>
  useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: async () => (await apiClient.get("/api/team/admin/practices/summary")).data,
    staleTime: 0,
    enabled: Boolean(serverUrl),
    refetchInterval: 5 * 60_000,
  });

/** 연습실 미정 수가 바뀌었을 수 있을 때 (배정 · 배정할 팀 바꾸기) 메뉴 숫자를 다시 받는다 */
export const recountUnsetPractices = (queryClient) =>
  queryClient.invalidateQueries({ queryKey: SUMMARY_KEY });

/**
 * 저장한 내용을 받아 둔 목록 모두에 바로 반영 (배정 · 기록 · 홈이 기간마다 따로 받아 둔다).
 * patch(prev) 가 돌려준 칸만 바꾼다
 */
export async function patchAdminPractices(queryClient, patch) {
  // 저장 전에 떠난 조회가 옛 값으로 덮지 않게 취소. 처음 받는 중인 것은 취소하면 다시 받지 않아 둔다
  await queryClient.cancelQueries({ queryKey: LISTS_KEY, predicate: (query) => query.state.data !== undefined });
  queryClient.setQueriesData({ queryKey: LISTS_KEY }, (prev) => (prev ? { ...prev, ...patch(prev) } : prev));
}

/** 화면에서 쓰는 날짜 키 · 시간 범위 · 보이는 팀 색을 붙이고, 날짜를 읽을 수 없는 연습은 뺀다 */
export const enrichPractices = (practices) =>
  practices
    .map((practice) => ({
      ...practice,
      dateKey: normalizeDateKey(practice.date),
      range: parsePracticeHourRange(practice.time),
      color: toVisibleTeamColor(practice.teamColor),
    }))
    .filter((practice) => practice.dateKey);

/**
 * 연습실을 배정할 팀 저장 (임원진 공용). 서버에는 예전 이름(pinnedTeamIds)으로 들어 있다.
 * 메뉴 숫자 · 홈 · 배정 목록이 함께 바뀌게 받아 둔 목록도 고친다.
 */
export async function saveTargetTeams(queryClient, teamIds) {
  const { data } = await apiClient.put("/api/team/admin/pins", { teamIds });
  const saved = Array.isArray(data?.pinnedTeamIds) ? data.pinnedTeamIds : teamIds;
  await patchAdminPractices(queryClient, () => ({ pinnedTeamIds: saved }));
  void recountUnsetPractices(queryClient);
  return saved;
}
