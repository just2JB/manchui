import { useMemo, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useInstallApp } from "../../../hooks/useInstallApp";
import { clubKeys } from "../../../queries/clubQueryKeys";
import { useMyReservationsQuery, useTeamPollsQuery, useTeamPracticesQuery, useTeamsPollsAndPractices, useUserTeamsQuery } from "../../../queries/useClubQueries";
import { lead } from "../../Formation/helper/helper";
import { findSpot } from "../../Formation/helper/spots";
import { filterVisibleReservations } from "../Reservation/reservationRetention";
import { isTeamLeader } from "../Team/teamUtils";
import { planOf } from "./clubPlan";
import { forTeam, fromTeam, topicOf } from "./clubTopics";
import { fitTopic, insteadOf, OPENING, whyNotNow } from "./clubWhy";

const NO_TEAMS = [];
const TEAM_PATH = /^\/club\/team\/(?!new\/?$|join\/)([^/]+)/;
/** 지금 화면의 팀 id. 그 팀의 설정 · 일정 종합 만들기 같은 안쪽 화면도 */
const teamOfPath = (pathname) => TEAM_PATH.exec(pathname)?.[1] ?? null;
/** 팀의 첫 화면인지 (안쪽 화면은 아니다) */
export const isTeamHome = (pathname) => pathname.split("/").filter(Boolean).length === 3 && teamOfPath(pathname) != null;
const POLL_PATH = /^\/club\/poll\/([^/]+)/;
/** 지금 화면이 어느 팀의 것인지. 일정 종합 화면이면 그 팀, 모르는 팀이면 "" · 팀의 화면이 아니면 null @param {string} pathname @param {object[]} [polls] */
function hereOf(pathname, polls = []) {
  const poll = POLL_PATH.exec(pathname)?.[1];
  return poll ? String(polls.find(({ _id }) => String(_id) === poll)?.teamId ?? "") : teamOfPath(pathname);
}

/** 일정 종합 화면에 나오는 자리 (PollRespond.jsx) */
const ON_POLL = new Set(["poll-share", "poll-table", "poll-mine-tab", "poll-me", "poll-mine"]);
const isOpening = () => document.querySelector("[data-spot-wait]") != null;
const watchOpening = (tell) => {
  const timer = setInterval(tell, 200);
  return () => clearInterval(timer);
};
const watchNothing = () => () => {};
/**
 * 지금 연 일정 종합 화면. 그 화면의 버튼이면 어느 팀이든 그대로 안내한다: 링크로 온 사람은 아직 그 팀의 팀원이 아니다.
 * opening: 화면을 받는 중. 마감했거나 없는 일정 종합이면 버튼이 나오지 않으므로 다 받을 때까지 기다린다 · isOnPoll: 그 화면에 있는(받는 중이면 있을 수 있는) 버튼인지
 */
function usePollPage() {
  const { pathname } = useLocation();
  const onPoll = POLL_PATH.test(pathname);
  const waits = useSyncExternalStore(onPoll ? watchOpening : watchNothing, isOpening);
  const opening = onPoll && waits;
  /** @param {import("./clubTopics").ClubTopic} topic */
  const isOnPoll = ({ path }) => onPoll && path.some((spot) => ON_POLL.has(spot) && (opening || findSpot(spot) != null));
  return { opening, isOnPoll };
}
/** 받지 못한 것이 있으면 다시 받는 함수, 없으면 null @param {import("@tanstack/react-query").UseQueryResult[]} queries */
function retryOf(queries) {
  const failed = queries.filter((one) => one.isLoadingError);
  return failed.length ? () => failed.forEach((one) => void one.refetch()) : null;
}

/** 내 팀들과 그 가운데 하나. 지금 보는 팀 → 곡장 · 부곡장인 팀 → 첫 팀 @param {string | null} [picked] 고른 팀 */
export function useClubTeam(picked = null) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const query = useUserTeamsQuery(user?._id);
  const { data } = query;
  const teams = data?.teams ?? NO_TEAMS;
  const find = (id) => id && teams.find((team) => String(team._id) === id);
  const team = find(picked) || find(teamOfPath(pathname)) || teams.find((one) => isTeamLeader(one, user?._id)) || teams[0] || null;
  return { userId: user?._id, teams, team, loaded: data != null, retry: retryOf([query]) };
}

/** 그 팀의 연습 잡기가 어디까지 왔는지. plan: 다 받기 전에는 null · retry: 받지 못했을 때 다시 받는 함수 @param {object | null} team @param {string} [userId] */
export function usePlan(team, userId) {
  const enabled = Boolean(team);
  const pollsQuery = useTeamPollsQuery(team?._id, { enabled });
  const practicesQuery = useTeamPracticesQuery(team?._id, { enabled });
  const [polls, practices] = [pollsQuery.data, practicesQuery.data];
  const plan = useMemo(() => (team && polls && practices ? planOf({ team, polls, practices, userId }) : null), [team, polls, practices, userId]);
  return { plan, retry: retryOf([pollsQuery, practicesQuery]) };
}

/** 그 팀의 버튼까지 안내하는 함수 (기능의 id, 팀) */
export function useLeadTeam() {
  const client = useQueryClient();
  const { pathname } = useLocation();
  return (id, team) => {
    const here = hereOf(pathname, client.getQueryData(clubKeys.teamPolls(team._id)));
    const start = here == null || here === String(team._id) ? forTeam : fromTeam;
    lead(start(topicOf(id), team));
  };
}

/** 내 팀들과 그 팀들의 일정 종합 · 연습 @returns {import("./clubWhy").ClubState} */
function useClubState() {
  const { user } = useAuth();
  const { data } = useUserTeamsQuery(user?._id);
  const { polls, practices } = useTeamsPollsAndPractices(data?.teams);
  const { installed } = useInstallApp();
  const { data: mine } = useMyReservationsQuery(user?._id);
  const booked = mine != null && filterVisibleReservations(mine.reservations, new Date()).length >= mine.quota.limit;
  return { userId: user?._id, teams: data?.teams, polls, practices, installed, booked, kakaoOnly: user?.authProvider === "kakao" };
}
/** 지금 화면의 팀 (hereOf). 묻는 창을 열 때부터 부르면 답에 쓸 것도 미리 받는다 */
export function usePageTeam() {
  const { pathname } = useLocation();
  return hereOf(pathname, useClubState().polls);
}
/** 지금 할 수 없는 까닭을 알려 주는 함수 */
export function useClubWhyNot() {
  const now = useClubState();
  const { pathname } = useLocation();
  const { opening, isOnPoll } = usePollPage();
  return (topic) => {
    if (isOnPoll(topic)) return opening ? OPENING : null;
    return whyNotNow(topic, now, hereOf(pathname, now.polls));
  };
}
/** 할 수 없을 때 대신 권할 것을 알려 주는 함수 */
export function useClubInstead() {
  const now = useClubState();
  const whyNot = useClubWhyNot();
  const { opening } = usePollPage();
  // 화면을 다 받으면 할 수 있는 것이 바뀐다. 권했다가 바꾸지 않는다
  return (topic) => (opening ? null : insteadOf(topic, now, whyNot));
}
/** 그 기능을 쓸 수 있는 팀으로 길을 맞추는 함수 */
export function useClubFit() {
  const now = useClubState();
  const { pathname } = useLocation();
  const { isOnPoll } = usePollPage();
  return (topic) => (isOnPoll(topic) ? topic : fitTopic(topic, now, hereOf(pathname, now.polls)));
}
