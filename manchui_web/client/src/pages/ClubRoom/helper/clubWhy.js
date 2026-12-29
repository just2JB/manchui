/** 그 기능을 쓸 수 있는 팀과, 버튼이 아예 없는 까닭 */
import { isPollActive } from "../Poll/pollUtils.js";
import { getUpcomingPractices } from "../Team/teamCalendarUtils.js";
import { isCoTeamLeader, isMainTeamLeader, isTeamLeader } from "../Team/teamUtils.js";
import { forTeam, fromTeam } from "./clubTopics.js";

/**
 * 지금 사정. 아직 받지 못한 것은 undefined 이고, 있는 것으로 본다
 * @typedef {{ userId?: string, teams?: object[], polls?: object[], practices?: object[], installed?: boolean }} ClubState polls · practices: 내 팀 모두의 일정 종합과 연습
 */

/** 그 역할로 할 수 있는 팀인지 */
const FITS = {
  team: () => true,
  lead: isTeamLeader,
  main: isMainTeamLeader,
  member: (team, userId) => !isTeamLeader(team, userId),
};
const has = (list, team, test) => !list || list.some((one) => String(one.teamId) === String(team._id) && test(one));
/** 멤버의 … 버튼이 있는지: 곡장은 자기 말고 모두, 부곡장은 팀원만 (TeamSettings.jsx) */
const canManage = (team, userId, id) => String(team.leaderId) !== id && (isMainTeamLeader(team, userId) || !isCoTeamLeader(team, id));
/** 그 팀에 있어야 하는 것 @type {Record<string, (team: object, now: ClubState) => boolean>} */
const HAS = {
  poll: (team, { polls }) => has(polls, team, isPollActive),
  "any-poll": (team, { polls }) => has(polls, team, () => true),
  "closed-poll": (team, { polls }) => has(polls, team, ({ closed }) => closed),
  practice: (team, { practices }) => has(practices && getUpcomingPractices(practices, { limit: 0 }), team, () => true),
  others: (team, { userId }) => (team.members ?? []).some((member) => canManage(team, userId, String(member?._id ?? member))),
};
const WHY = {
  noTeam: "들어가 있는 팀이 있어야 보이는 버튼",
  lead: "곡장 · 부곡장에게만 보이는 버튼",
  main: "곡장에게만 보이는 버튼",
  member: "곡장 · 부곡장에게는 없는 버튼",
  invited: "받은 링크를 열면 나오는 버튼",
  poll: "진행 중인 일정 종합이 있어야 보이는 버튼",
  "any-poll": "일정 종합이 있어야 보이는 버튼",
  "closed-poll": "마감한 일정 종합이 있어야 보이는 버튼",
  practice: "잡힌 연습이 있어야 보이는 버튼",
  others: "관리할 다른 팀원이 있어야 보이는 버튼",
  install: "이미 설치한 앱",
};

const inRole = ({ role }, { userId, teams = [] }) => teams.filter((team) => FITS[role](team, userId));
const isAble = ({ need }, now) => (team) => !need || HAS[need](team, now);

/** 안내할 수 있으면 null @param {import("./clubTopics.js").ClubTopic} topic @param {ClubState} now */
export function whyNotNow(topic, now) {
  const { role, need } = topic;
  if (need === "invited") return WHY.invited;
  if (need === "install") return now.installed ? WHY.install : null;
  if (!role || !now.teams) return null;
  if (now.teams.length === 0) return WHY.noTeam;
  const teams = inRole(topic, now);
  if (teams.length === 0) return WHY[role];
  return teams.some(isAble(topic, now)) ? null : WHY[need];
}

/**
 * 그 기능을 쓸 수 있는 팀으로 가는 길. 아무 카드나 눌러도 되면 그대로 둔다
 * @param {import("./clubTopics.js").ClubTopic} topic @param {ClubState} now
 * @param {string | null} here 지금 화면의 팀 (팀의 화면이 아니면 null, 어느 팀인지 모르면 "")
 */
export function fitTopic(topic, now, here) {
  if (!topic.role || !now.teams) return topic;
  const teams = inRole(topic, now);
  const able = teams.filter(isAble(topic, now));
  if (able.length === 0 || able.some((team) => String(team._id) === here)) return topic;
  if (here != null) return fromTeam(topic, able[0]);
  return able.length === teams.length ? topic : forTeam(topic, able[0]);
}
