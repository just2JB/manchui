/** 연습을 잡는 순서와, 지금 할 차례. 그리는 것은 PlanAnswer.jsx 가 한다 */
import { getPendingTeamMembers, isPollActive, isPollPast } from "../Poll/pollUtils.js";
import { getUpcomingPractices } from "../Team/teamCalendarUtils.js";
import { isTeamLeader } from "../Team/teamUtils.js";

/**
 * @typedef {"invite" | "ask" | "collect" | "pick" | "place"} StepId
 * @typedef {{ id: StepId, topic: string, name: string, note: string, done: boolean, can: boolean }} PlanStep
 *   topic: 안내할 기능 (clubTopics.js 의 id) · can: 내가 할 수 있는 단계인지
 */

const hasPlace = ({ place }) => {
  const value = String(place ?? "").trim();
  return Boolean(value) && value !== "미확정";
};
const OBJECT_ID = /^[0-9a-f]{24}$/i;
/** 만든 때 (ms). 따로 적혀 있지 않으면 id 의 앞자리에 있다. 알 수 없으면 NaN */
const madeAt = ({ _id, createdAt }) => (createdAt ? Date.parse(createdAt) : OBJECT_ID.test(_id) ? parseInt(String(_id).slice(0, 8), 16) * 1000 : NaN);
/** 이 일정 종합으로 잡은 연습인지. 어느 것으로 잡았는지 적히지 않은 연습(직접 입력)은 그 뒤에 만들었고 날짜가 겹치면 그렇다고 본다 */
const isFrom = (poll) => (practice) =>
  practice.pollId ? String(practice.pollId) === String(poll._id) : (poll.dates ?? []).includes(practice.dateKey) && !(madeAt(practice) < madeAt(poll));

/** 지금 이야기할 일정 종합: 열려 있는 것, 그 가운데 아직 연습을 안 잡은 것 먼저. 날짜가 다 지난 것은 뺀다 */
function currentPoll(polls, upcoming) {
  const left = polls.filter((poll) => !isPollPast(poll));
  const open = left.filter(isPollActive);
  const free = (poll) => !upcoming.some(isFrom(poll));
  return open.find(free) ?? open[0] ?? left.find(free) ?? left[0] ?? null;
}

/**
 * 팀 하나의 연습 잡기: 되는 시간을 묻고 → 답을 모으고 → 연습으로 정하고 → 장소를 정한다. 혼자인 팀은 초대부터
 * @returns {{ steps: PlanStep[], now: PlanStep | null, at: number, poll: object | null, waiting: number }}
 *   now: 할 차례 (다 끝났으면 null) · at: now 가 몇 번째인지 · waiting: 아직 답하지 않은 팀원 수
 */
export function planOf({ team, polls = [], practices = [], userId }) {
  const lead = isTeamLeader(team, userId);
  const members = (team.members ?? []).map((member) => String(member?._id ?? member));
  const upcoming = getUpcomingPractices(practices, { limit: 0 });
  const poll = currentPoll(polls, upcoming);
  const waiting = poll ? getPendingTeamMembers(poll, members) : members;
  const answered = poll != null && !waiting.includes(String(userId));
  const open = isPollActive(poll);
  const made = poll ? upcoming.filter(isFrom(poll)) : upcoming;
  const bare = made.filter((practice) => !hasPlace(practice));

  /** @type {PlanStep[]} */
  const steps = [
    { id: "ask", topic: "poll-new", name: "되는 시간 묻기", note: "일정 종합을 만들어 링크 보내기", done: poll != null || made.length > 0, can: lead },
    {
      id: "collect",
      topic: open && !answered ? "answer" : "poll-share",
      name: open && !answered ? "내 시간 입력" : "답 모으기",
      note: poll ? `팀원 ${members.length}명 중 ${members.length - waiting.length}명 응답` : "팀원이 되는 시간 칠하기",
      done: made.length > 0 || (poll != null && (!open || waiting.length === 0)),
      can: open,
    },
    { id: "pick", topic: "practice-add", name: "시간 골라 연습 추가", note: made.length ? `잡힌 연습 ${made.length}개` : "많이 되는 시간 누르기", done: made.length > 0, can: lead },
    {
      id: "place",
      topic: "practice-place",
      name: "장소 정하기",
      note: bare.length ? `장소가 없는 연습 ${bare.length}개` : "잡은 연습을 눌러 적기",
      done: made.length > 0 && bare.length === 0,
      can: lead && made.length > 0,
    },
  ];
  if (members.length <= 1) {
    steps.unshift({ id: "invite", topic: "invite", name: "팀원 초대하기", note: "아직 나 혼자인 팀", done: false, can: true });
  }
  const at = steps.findIndex((step) => !step.done);
  return { steps, now: steps[at] ?? null, at, poll, waiting: waiting.length };
}
