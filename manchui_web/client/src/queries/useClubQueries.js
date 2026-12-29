import { useCallback } from "react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import apiClient, { serverUrl } from "../api/apiClient";
import { DEFAULT_RESERVATION_QUOTA } from "../pages/ClubRoom/Reservation/reservationMine";
import {
  checkTeamInvite,
  fetchAllReservations,
  fetchMyReservations,
  fetchPracticesForTeams,
  fetchRecommendationsPage,
  fetchPopularRecommendTags,
  fetchTeamDetail,
  fetchTeamInviteCode,
  fetchTeamPractices,
  fetchUserTeams,
  renewTeamInviteCode,
} from "./clubFetchers";
import { clubKeys, teamIdsKey } from "./clubQueryKeys";
import { fetchMyOpenPolls, fetchTeamPolls } from "../api/pollApi";
import { fetchNearbyStudios } from "../api/studioApi";
const RECOMMEND_PAGE_SIZE = 16;

export function useInvalidateClubReservations(userId) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: clubKeys.reservationsAll(),
    });
    if (userId) {
      void queryClient.invalidateQueries({
        queryKey: clubKeys.reservationsMine(userId),
      });
    }
  }, [queryClient, userId]);
}

export function useInvalidateClubHome(userId) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    if (!userId) return;
    void queryClient.invalidateQueries({ queryKey: clubKeys.teams(userId) });
    void queryClient.invalidateQueries({
      queryKey: [...clubKeys.all, "practices", userId],
    });
    void queryClient.invalidateQueries({
      queryKey: clubKeys.openPolls(userId),
    });
    void queryClient.invalidateQueries({
      queryKey: clubKeys.reservationsMine(userId),
    });
  }, [queryClient, userId]);
}

export function useInvalidateClubTeams(userId) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    if (!userId) return;
    void queryClient.invalidateQueries({ queryKey: clubKeys.teams(userId) });
    void queryClient.invalidateQueries({
      queryKey: [...clubKeys.all, "practices", userId],
    });
    // 팀 상세·연습·투표 화면 캐시도 새로 받게
    void queryClient.invalidateQueries({ queryKey: [...clubKeys.all, "team"] });
  }, [queryClient, userId]);
}

export function useInvalidateClubRecommendations() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: [...clubKeys.all, "recommendations"],
    });
  }, [queryClient]);
}

export function useUserTeamsQuery(userId) {
  return useQuery({
    queryKey: clubKeys.teams(userId),
    queryFn: () => fetchUserTeams(userId),
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
}

/** enabled: 팀 목록을 받기 전에는 끈다 (빈 팀 목록으로 먼저 성공해 '연습 없음'이 잠깐 보인다) */
export function usePracticesQuery(userId, teams, { enabled = true } = {}) {
  const idsKey = teamIdsKey(teams);
  return useQuery({
    queryKey: clubKeys.practices(userId, idsKey),
    queryFn: () => fetchPracticesForTeams(teams),
    enabled: Boolean(userId) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useMyOpenPollsQuery(userId) {
  return useQuery({
    queryKey: clubKeys.openPolls(userId),
    queryFn: fetchMyOpenPolls,
    enabled: Boolean(userId),
    placeholderData: keepPreviousData,
  });
}

export function useMyReservationsQuery(userId) {
  return useQuery({
    queryKey: clubKeys.reservationsMine(userId),
    queryFn: fetchMyReservations,
    enabled: Boolean(userId) && Boolean(serverUrl),
    placeholderData: keepPreviousData,
  });
}

export function useAllReservationsQuery() {
  return useQuery({
    queryKey: clubKeys.reservationsAll(),
    queryFn: fetchAllReservations,
    enabled: Boolean(serverUrl),
    placeholderData: keepPreviousData,
  });
}

/** 주변 연습실 목록 */
export function useNearbyStudiosQuery() {
  return useQuery({
    queryKey: clubKeys.nearbyStudios(),
    queryFn: fetchNearbyStudios,
    enabled: Boolean(serverUrl),
  });
}

export function useRecommendationsInfiniteQuery(sort, q) {
  return useInfiniteQuery({
    queryKey: clubKeys.recommendations(sort, q),
    queryFn: ({ pageParam, signal }) =>
      fetchRecommendationsPage({
        signal,
        sort,
        q,
        skip: pageParam,
        limit: RECOMMEND_PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.hasMore ? lastPageParam + RECOMMEND_PAGE_SIZE : undefined,
    enabled: Boolean(serverUrl),
    placeholderData: keepPreviousData,
  });
}

export function useReservationMutations() {
  const queryClient = useQueryClient();

  /** 전체·내 예약 모두 갱신 (이미 찬 시간 · 이미 지워진 예약이라 실패해도 현황을 새로 받는다) */
  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: [...clubKeys.all, "reservations"],
    });
  };

  const createReservation = useMutation({
    mutationFn: (payload) =>
      apiClient.post("/api/reservation/make", payload, {
        withCredentials: true,
      }),
    onSettled: invalidate,
  });

  const deleteReservation = useMutation({
    mutationFn: (id) =>
      apiClient.delete(`/api/reservation/${id}`, { withCredentials: true }),
    onSettled: invalidate,
  });

  return { createReservation, deleteReservation, invalidate };
}

/** 첫 로드만 true — 캐시가 있으면 스켈레톤 없이 이전 데이터 표시 */
export function isClubInitialLoading(query) {
  return query.isLoading;
}

/** 처음부터 받지 못해 보여 줄 데이터가 없을 때만 true — 다시 받다 실패하면 받아 둔 데이터를 그대로 보여 준다 */
export function isClubLoadFailed(query) {
  return query.isLoadingError;
}

export function emptyReservationsMine() {
  return { reservations: [], quota: { ...DEFAULT_RESERVATION_QUOTA } };
}

/* ───────── 팀 한 개 (상세·설정·참여·연습 만들기 화면이 같이 씀) ───────── */

/** 팀원이 같이 고치는 데이터라 짧게: 10초 지나 다시 들어오면 캐시를 보여 주며 뒤에서 새로 받는다 */
const TEAM_STALE_TIME_MS = 10_000;

const selectTeam = (detail) => detail?.team ?? null;

/** 팀 정보만 (없는 팀이면 data === null) */
export function useTeamQuery(teamId) {
  return useQuery({
    queryKey: clubKeys.team(teamId),
    queryFn: () => fetchTeamDetail(teamId),
    staleTime: TEAM_STALE_TIME_MS,
    enabled: Boolean(teamId),
    select: selectTeam,
  });
}

const teamPracticesQuery = (teamId) => ({
  queryKey: clubKeys.teamPractices(teamId),
  queryFn: () => fetchTeamPractices(teamId),
  staleTime: TEAM_STALE_TIME_MS,
});
const teamPollsQuery = (teamId) => ({
  queryKey: clubKeys.teamPolls(teamId),
  queryFn: () => fetchTeamPolls(teamId),
  staleTime: TEAM_STALE_TIME_MS,
});

export function useTeamPracticesQuery(teamId, { enabled = true } = {}) {
  return useQuery({ ...teamPracticesQuery(teamId), enabled: Boolean(teamId) && enabled });
}

export function useTeamPollsQuery(teamId, { enabled = true } = {}) {
  return useQuery({ ...teamPollsQuery(teamId), enabled: Boolean(teamId) && enabled });
}

const NO_TEAMS = [];
/** 다 받았을 때만 한 줄로 잇는다. 낡아서 새로 받는 동안에는 모르는 것(undefined)으로 둔다 */
const joinAll = (results) =>
  results.every((one) => one.data && !(one.isStale && one.isFetching)) ? results.flatMap((one) => one.data) : undefined;
/** 여러 팀의 일정 종합과 연습을 한꺼번에. 팀 화면과 같은 캐시를 쓴다 @param {object[] | undefined} teams */
export function useTeamsPollsAndPractices(teams = NO_TEAMS) {
  const ids = teams.map((team) => String(team._id));
  const polls = useQueries({ queries: ids.map(teamPollsQuery), combine: joinAll });
  const practices = useQueries({ queries: ids.map(teamPracticesQuery), combine: joinAll });
  return { polls, practices };
}

/** 일정 종합을 만들거나 답한 뒤: 그 팀의 목록과 홈의 진행 중 목록을 새로 받게 한다 */
export function useInvalidatePolls(userId) {
  const queryClient = useQueryClient();
  return useCallback(
    (teamId) => {
      void queryClient.invalidateQueries({ queryKey: clubKeys.teamPolls(teamId) });
      if (userId) void queryClient.invalidateQueries({ queryKey: clubKeys.openPolls(userId) });
    },
    [queryClient, userId],
  );
}

/** 초대 값은 드물게 바뀐다 (새로 만들기 · 내보내기). 창으로 돌아올 때 이보다 오래됐으면 다시 받는다 */
const TEAM_INVITE_STALE_TIME_MS = 5 * 60_000;

const teamInviteQuery = (teamId) => ({
  queryKey: clubKeys.teamInvite(teamId),
  queryFn: () => fetchTeamInviteCode(teamId),
  staleTime: TEAM_INVITE_STALE_TIME_MS,
});

/**
 * 초대 링크에 넣을 값 (팀원만) → { inviteCode, getInviteCode }.
 * 화면을 열 때 미리 받아 둔다: 누른 뒤에 받으면 iOS 가 공유 창을 띄워 주지 않을 수 있다.
 * getInviteCode 는 받아 둔 값을 바로 주고, 없거나 오래됐으면 새로 받는다
 */
export function useTeamInviteCode(teamId, { enabled = true } = {}) {
  const queryClient = useQueryClient();
  const { data } = useQuery({ ...teamInviteQuery(teamId), enabled: Boolean(teamId) && enabled });
  const getInviteCode = useCallback(
    () => queryClient.fetchQuery(teamInviteQuery(teamId)),
    [queryClient, teamId],
  );
  return { inviteCode: data ?? "", getInviteCode };
}

/** 초대 링크를 새로 만들고, 받아 둔 값도 바꾼다 */
export function useRenewTeamInvite(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => renewTeamInviteCode(teamId),
    onSuccess: (inviteCode) => queryClient.setQueryData(clubKeys.teamInvite(teamId), inviteCode),
  });
}

export function useTeamInviteCheckQuery(teamId, inviteCode) {
  return useQuery({
    queryKey: clubKeys.teamInviteCheck(teamId, inviteCode),
    queryFn: () => checkTeamInvite(teamId, inviteCode),
    staleTime: 0,
    enabled: Boolean(teamId && inviteCode),
  });
}

/** 팀 카드에 손가락·마우스가 닿을 때 미리 받아 두기 */
export function usePrefetchTeam() {
  const queryClient = useQueryClient();
  return useCallback(
    (teamId) => {
      if (!teamId) return;
      void queryClient.prefetchQuery({
        queryKey: clubKeys.team(teamId),
        queryFn: () => fetchTeamDetail(teamId),
        staleTime: TEAM_STALE_TIME_MS,
      });
      void queryClient.prefetchQuery({
        queryKey: clubKeys.teamPractices(teamId),
        queryFn: () => fetchTeamPractices(teamId),
        staleTime: TEAM_STALE_TIME_MS,
      });
    },
    [queryClient],
  );
}

export function usePopularRecommendTagsQuery() {
  return useQuery({
    queryKey: clubKeys.recommendTags(),
    queryFn: fetchPopularRecommendTags,
    enabled: Boolean(serverUrl),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * 추천 하나의 좋아요 · 스크랩을 바꾸면: 모든 목록 캐시(정렬 · 검색별)에 같이 반영하고,
 * 지금 화면이 아닌 목록은 다음에 열 때 다시 받게 한다 (인기순 순서가 바뀔 수 있음).
 */
export function patchRecommendationInLists(queryClient, id, patch, { refetchOthers = true } = {}) {
  const isList = (query) => {
    const key = query.queryKey;
    return key[1] === "recommendations" && key[2] && typeof key[2] === "object" && "sort" in key[2];
  };
  queryClient.setQueriesData({ predicate: isList }, (old) => {
    if (!old?.pages) return old;
    return {
      ...old,
      pages: old.pages.map((page) => ({
        ...page,
        items: page.items.map((it) => (String(it._id) === String(id) ? { ...it, ...patch } : it)),
      })),
    };
  });
  if (refetchOthers) {
    // 보고 있는 목록은 그대로(낙관적 반영), 안 보이는 목록만 낡음 표시 → 열 때 새로 받음
    void queryClient.invalidateQueries({ predicate: isList, refetchType: "none" });
  }
}
