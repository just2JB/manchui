/** 연습 잡는 순서 단위 테스트 (Node 기본 테스트 도구). 실행: npm test */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { planOf } from "./clubPlan.js";
import { topicOf } from "./clubTopics.js";
import { fitTopic, insteadOf, whyNotNow } from "./clubWhy.js";

const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const member = (_id) => ({ _id, username: _id });
const team = { _id: "t1", leaderId: "me", coLeaderIds: ["co"], members: ["me", "co", "lee"].map(member) };
const answer = (userId) => ({ _id: `r-${userId}`, kind: "user", userId, name: userId, availability: [{ date: day(1), hours: [19] }] });
const poll = (more) => ({ _id: "p1", teamId: "t1", dates: [day(1), day(2)], startHour: 18, endHour: 22, closed: false, responses: [], ...more });
const practice = (more) => ({ _id: "x1", teamId: "t1", date: day(1), time: "19:00-21:00", place: "미확정", ...more });
const now = (state, userId = "me") => {
  const plan = planOf({ team, userId, ...state });
  return [plan.now?.id ?? null, plan.now?.topic ?? null, plan.now?.can ?? null];
};

describe("연습 잡는 순서", () => {
  test("혼자인 팀은 초대부터", () => {
    const alone = { ...team, members: [member("me")] };
    const plan = planOf({ team: alone, userId: "me" });
    assert.equal(plan.now.id, "invite");
    assert.equal(plan.steps.length, 5);
    assert.equal(planOf({ team, userId: "me" }).steps.length, 4);
  });
  test("시간 묻기 → 내 시간 → 답 모으기 → 연습 추가 → 장소", () => {
    assert.deepEqual(now({}), ["ask", "poll-new", true]);
    assert.deepEqual(now({ polls: [poll()] }), ["collect", "answer", true]);
    assert.deepEqual(now({ polls: [poll({ responses: [answer("me")] })] }), ["collect", "poll-share", true]);
    const all = poll({ responses: ["me", "co", "lee"].map(answer) });
    assert.deepEqual(now({ polls: [all] }), ["pick", "practice-add", true]);
    assert.deepEqual(now({ polls: [all], practices: [practice()] }), ["place", "practice-place", true]);
    assert.deepEqual(now({ polls: [all], practices: [practice({ place: "동아리방" })] }), [null, null, null]);
  });
  test("다 답하지 않아도 마감하면 시간을 고른다", () => {
    assert.deepEqual(now({ polls: [poll({ closed: true, responses: [answer("me")] })] }), ["pick", "practice-add", true]);
  });
  test("다 답하기 전에 마감했으면 몇 명이 남았는지 안다", () => {
    const waiting = (more) => planOf({ team, userId: "me", polls: [poll({ closed: true, ...more })] }).waiting;
    assert.equal(waiting({ responses: [answer("me")] }), 2);
    assert.equal(waiting({ responses: ["me", "co", "lee"].map(answer) }), 0);
  });
  test("다른 일정 종합으로 잡은 연습은 날짜가 겹쳐도 세지 않는다", () => {
    const old = practice({ pollId: "p0", place: "동아리방" });
    assert.deepEqual(now({ polls: [poll()], practices: [old] }), ["collect", "answer", true]);
    assert.deepEqual(now({ polls: [poll()], practices: [practice({ pollId: "p1" })] }), ["place", "practice-place", true]);
  });
  test("직접 넣은 연습은 일정 종합보다 나중에 만든 것만 센다", () => {
    const asked = poll({ createdAt: "2026-12-20T10:00:00.000Z" });
    const madeOn = (when, more) => practice({ _id: `${Math.floor(Date.parse(when) / 1000).toString(16)}${"0".repeat(16)}`, pollId: null, ...more });
    assert.deepEqual(now({ polls: [asked], practices: [madeOn("2026-12-19T10:00:00.000Z", { place: "동아리방" })] }), ["collect", "answer", true]);
    assert.deepEqual(now({ polls: [asked], practices: [madeOn("2026-12-21T10:00:00.000Z")] }), ["place", "practice-place", true]);
  });
  test("열린 것을 다 잡았으면 연습 없이 마감한 옛것으로 돌아가지 않는다", () => {
    const polls = [poll(), poll({ _id: "p0", closed: true, dates: [day(3)] })];
    assert.deepEqual(now({ polls, practices: [practice({ pollId: "p1", place: "동아리방" })] }), [null, null, null]);
  });
  test("일정 종합 없이 바로 만든 연습에는 장소만 남는다", () => {
    assert.deepEqual(now({ practices: [practice()] }), ["place", "practice-place", true]);
  });
  test("지난 연습과 지난 일정 종합은 세지 않는다", () => {
    assert.deepEqual(now({ polls: [poll({ dates: [day(-3)] })], practices: [practice({ date: day(-3) })] }), ["ask", "poll-new", true]);
  });
  test("팀원은 내 시간만 할 수 있다", () => {
    assert.deepEqual(now({}, "lee"), ["ask", "poll-new", false]);
    assert.deepEqual(now({ polls: [poll()] }, "lee"), ["collect", "answer", true]);
    assert.deepEqual(now({ polls: [poll({ responses: ["me", "co", "lee"].map(answer) })] }, "lee"), ["pick", "practice-add", false]);
    assert.deepEqual(now({}, "co"), ["ask", "poll-new", true]);
  });
  test("단계마다 안내할 기능이 있다", () => {
    const { steps } = planOf({ team: { ...team, members: [member("me")] }, userId: "me", polls: [poll()] });
    for (const step of steps) assert.ok(topicOf(step.topic), step.topic);
  });
});

describe("지금 할 수 없는 까닭", () => {
  const why = (id, state) => whyNotNow(topicOf(id), { userId: "me", teams: [team], polls: [poll()], practices: [practice()], installed: false, ...state });
  test("할 수 있으면 까닭이 없다", () => {
    for (const id of ["plan", "invite", "poll-new", "answer", "practice-add", "practice-place", "transfer", "co-leader", "kick", "reserve", "install", "theme"]) assert.equal(why(id), null, id);
  });
  test("팀이 없으면 팀 기능은 모두 까닭이 있다", () => {
    for (const id of ["invite", "poll-new", "answer", "team-quit"]) assert.match(why(id, { teams: [] }), /팀이 있어야/, id);
    assert.equal(why("team-new", { teams: [] }), null);
    assert.equal(why("plan", { teams: [] }), null);
  });
  test("역할이 맞아야 한다", () => {
    assert.match(why("poll-new", { userId: "lee" }), /곡장 · 부곡장에게만/);
    assert.equal(why("poll-new", { userId: "co" }), null);
    assert.match(why("transfer", { userId: "co" }), /^곡장에게만/);
    assert.match(why("team-quit"), /곡장 · 부곡장에게는 없는/);
    assert.equal(why("team-quit", { userId: "lee" }), null);
    assert.equal(why("invite", { userId: "lee" }), null);
  });
  test("일정 종합이나 연습이 있어야 하는 것", () => {
    assert.match(why("answer", { polls: [] }), /진행 중인 일정 종합이 있어야/);
    assert.match(why("answer", { polls: [poll({ teamId: "t2" })] }), /진행 중인 일정 종합이 있어야/);
    assert.match(why("practice-place", { practices: [] }), /연습이 있어야/);
    assert.match(why("practice-place", { practices: [practice({ date: day(-1) })] }), /연습이 있어야/);
  });
  test("마감한 일정 종합에도 결과 · 응답 수 · 삭제가 있고, 다시 열기는 그때만 있다", () => {
    const closed = { polls: [poll({ closed: true })] };
    for (const id of ["poll-table", "poll-who", "poll-delete", "poll-reopen"]) assert.equal(why(id, closed), null, id);
    for (const id of ["answer", "poll-share", "poll-close"]) assert.match(why(id, closed), /^진행 중인/, id);
    assert.match(why("poll-reopen"), /^마감한/);
    assert.match(why("poll-table", { polls: [] }), /^일정 종합이 있어야/);
  });
  test("관리할 팀원이 있어야 멤버의 … 버튼이 있다", () => {
    const alone = { teams: [{ ...team, members: [member("me")] }] };
    for (const id of ["transfer", "co-leader", "kick"]) assert.match(why(id, alone), /다른 팀원이 있어야/, id);
    // 부곡장은 곡장과 부곡장을 내보낼 수 없다
    assert.equal(why("kick", { userId: "co" }), null);
    assert.match(why("kick", { userId: "co", teams: [{ ...team, members: ["me", "co"].map(member) }] }), /다른 팀원이 있어야/);
  });
  test("아직 받지 못했으면 막지 않는다", () => {
    assert.equal(why("poll-new", { teams: undefined }), null);
    assert.equal(why("answer", { polls: undefined }), null);
    assert.equal(why("practice-place", { practices: undefined }), null);
  });
  test("비밀번호는 카카오로 가입한 계정에 없다", () => {
    assert.equal(why("password"), null);
    assert.match(why("password", { kakaoOnly: true }), /^카카오로 가입한/);
  });
  test("예약할 수 있는 건수를 다 쓰면 예약할 수 없다", () => {
    assert.equal(why("reserve"), null);
    assert.match(why("reserve", { booked: true }), /건수를 모두 사용/);
    assert.equal(why("reserve-mine", { booked: true }), null);
  });
  test("받은 링크와 설치", () => {
    assert.match(why("join"), /받은 링크/);
    assert.match(why("install", { installed: true }), /이미 설치/);
  });
});

describe("할 수 없을 때 대신 권할 것", () => {
  const instead = (id, state, whyNot) => {
    const now = { userId: "lee", teams: [team], polls: [poll()], practices: [practice()], ...state };
    return insteadOf(topicOf(id), now, whyNot ?? ((other) => whyNotNow(other, now)))?.id ?? null;
  };
  test("팀원이 투표를 물으면 내 시간 입력을, 연습 장소를 물으면 내 연습을", () => {
    assert.equal(instead("poll-new"), "answer");
    assert.equal(instead("practice-place"), "practice-see");
    assert.equal(instead("practice-time"), "practice-see");
  });
  test("그것도 할 수 없으면 권하지 않는다", () => {
    assert.equal(instead("poll-new", { polls: [] }), null);
    assert.equal(instead("team-delete"), null);
  });
  test("팀이 없으면 팀 만들기", () => {
    assert.equal(instead("invite", { teams: [] }), "team-new");
    assert.equal(instead("poll-new", { teams: [] }), "team-new");
    assert.equal(instead("join", { teams: [] }), null);
    // 팀이 없으면 모아 볼 연습도 없다
    assert.equal(instead("practice-place", { teams: [] }), "team-new");
    assert.equal(instead("practice-time", { teams: [] }), "team-new");
    // 링크로 온 사람은 팀이 없어도 그 화면에서 답할 수 있다
    assert.equal(instead("poll-new", { teams: [] }, (other) => (other.id === "answer" ? null : "")), "answer");
  });
  test("예약을 다 썼으면 내 예약", () => {
    assert.equal(instead("reserve", { booked: true }), "reserve-mine");
  });
});

describe("팀이 여럿일 때", () => {
  const second = { ...team, _id: "t2", name: "둘째" };
  const joined = { ...team, _id: "t3", name: "셋째", leaderId: "lee", coLeaderIds: [] };
  const state = { userId: "me", teams: [{ ...team, name: "첫째" }, second], polls: [poll({ teamId: "t2" })], practices: [] };
  const route = (id, here = null, more) => {
    const { path, from } = fitTopic(topicOf(id), { ...state, ...more }, here);
    return [from ?? null, path[0], path[1]];
  };
  test("일정 종합이 있는 팀의 카드를 가리킨다", () => {
    assert.deepEqual(route("answer"), [null, "tab-team", "card-t2"]);
    assert.equal(fitTopic(topicOf("answer"), state, null).names["card-t2"], "둘째");
  });
  test("되는 팀의 화면에 있으면 그 팀의 카드로, 다른 팀의 화면이면 그 팀의 화면부터 연다", () => {
    assert.deepEqual(route("answer", "t2"), [null, "tab-team", "card-t2"]);
    assert.deepEqual(route("answer", "t1"), ["/club/team/t2", "team-back", "practice-tab"]);
    assert.deepEqual(route("answer", ""), ["/club/team/t2", "team-back", "practice-tab"]);
    assert.equal(fitTopic(topicOf("answer"), state, "t1").fromName, "둘째");
  });
  test("어느 팀이어도 되면 아무 카드나 고르게 둔다", () => {
    assert.deepEqual(route("poll-new"), [null, "tab-team", "lead-card"]);
    assert.deepEqual(route("poll-new", null, { teams: [...state.teams, joined] }), [null, "tab-team", "lead-card"]);
    assert.deepEqual(route("invite"), [null, "tab-team", "team-card"]);
  });
  test("되돌리기 어려운 것은 보고 있는 팀에서만 찾는다", () => {
    const mixed = { ...state, teams: [...state.teams, joined] };
    assert.match(whyNotNow(topicOf("team-delete"), mixed, "t3"), /^곡장에게만/);
    assert.match(whyNotNow(topicOf("team-quit"), mixed, "t1"), /곡장 · 부곡장에게는 없는/);
    assert.equal(whyNotNow(topicOf("team-delete"), mixed, "t2"), null);
    assert.deepEqual(route("team-delete", "t2", mixed), [null, "tab-team", "card-t2"]);
    // 팀의 화면이 아니면 할 수 있는 팀으로
    assert.equal(whyNotNow(topicOf("team-quit"), mixed), null);
    assert.deepEqual(route("team-quit", null, mixed), [null, "tab-team", "member-card"]);
    // 다른 것은 되는 팀으로 데려간다
    assert.equal(whyNotNow(topicOf("poll-new"), mixed, "t3"), null);
  });
  test("아직 모르거나 되는 팀이 없으면 그대로 둔다", () => {
    assert.deepEqual(route("answer", null, { teams: undefined }), [null, "tab-team", "team-card"]);
    assert.deepEqual(route("answer", null, { polls: [] }), [null, "tab-team", "team-card"]);
    // 일정 종합 화면인데 목록을 아직 못 받았다
    assert.deepEqual(route("answer", "", { polls: undefined }), [null, "tab-team", "team-card"]);
    assert.deepEqual(route("reserve", "t1"), [null, "tab-reservation", "reserve-club"]);
  });
});
