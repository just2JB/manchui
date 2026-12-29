import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useInstallApp } from "../../../hooks/useInstallApp";
import { clubKeys } from "../../../queries/clubQueryKeys";
import { useTeamPollsQuery, useTeamPracticesQuery, useTeamsPollsAndPractices, useUserTeamsQuery } from "../../../queries/useClubQueries";
import { lead } from "../../Formation/helper/helper";
import { isTeamLeader } from "../Team/teamUtils";
import { planOf } from "./clubPlan";
import { forTeam, fromTeam, topicOf } from "./clubTopics";
import { fitTopic, whyNotNow } from "./clubWhy";

const NO_TEAMS = [];
const TEAM_PATH = /^\/club\/team\/(?!new\/?$|join\/)([^/]+)/;
/** 지금 화면의 팀 id */
export const teamOfPath = (pathname) => TEAM_PATH.exec(pathname)?.[1] ?? null;
const POLL_PATH = /^\/club\/poll\/([^/]+)/;
/** 지금 화면이 어느 팀의 것인지. 일정 종합 화면이면 그 팀, 모르는 팀이면 "" · 팀의 화면이 아니면 null @param {string} pathname @param {object[]} [polls] */
function hereOf(pathname, polls = []) {
  const poll = POLL_PATH.exec(pathname)?.[1];
  return poll ? String(polls.find(({ _id }) => String(_id) === poll)?.teamId ?? "") : teamOfPath(pathname);
}

/** 내 팀들과 그 가운데 하나. 지금 보는 팀 → 곡장 · 부곡장인 팀 → 첫 팀 @param {string | null} [picked] 고른 팀 */
export function useClubTeam(picked = null) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { data } = useUserTeamsQuery(user?._id);
  const teams = data?.teams ?? NO_TEAMS;
  const find = (id) => id && teams.find((team) => String(team._id) === id);
  const team = find(picked) || find(teamOfPath(pathname)) || teams.find((one) => isTeamLeader(one, user?._id)) || teams[0] || null;
  return { userId: user?._id, teams, team, loaded: data != null };
}

/** 그 팀의 연습 잡기가 어디까지 왔는지. 다 받기 전에는 null @param {object | null} team @param {string} [userId] */
export function usePlan(team, userId) {
  const enabled = Boolean(team);
  const { data: polls } = useTeamPollsQuery(team?._id, { enabled });
  const { data: practices } = useTeamPracticesQuery(team?._id, { enabled });
  return useMemo(() => (team && polls && practices ? planOf({ team, polls, practices, userId }) : null), [team, polls, practices, userId]);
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
export function useClubState() {
  const { user } = useAuth();
  const { data } = useUserTeamsQuery(user?._id);
  const { polls, practices } = useTeamsPollsAndPractices(data?.teams);
  const { installed } = useInstallApp();
  return { userId: user?._id, teams: data?.teams, polls, practices, installed };
}
/** 지금 할 수 없는 까닭을 알려 주는 함수 */
export function useClubWhyNot() {
  const now = useClubState();
  return (topic) => whyNotNow(topic, now);
}
/** 그 기능을 쓸 수 있는 팀으로 길을 맞추는 함수 */
export function useClubFit() {
  const now = useClubState();
  const { pathname } = useLocation();
  return (topic) => fitTopic(topic, now, hereOf(pathname, now.polls));
}
