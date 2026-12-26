import { normalizeDateKey, WEEK_LABELS } from "../Team/teamCalendarUtils.js";

export const POLL_DEFAULT_START_HOUR = 10;
export const POLL_DEFAULT_END_HOUR = 24;
export const POLL_MAX_DATES = 31;
export const GUEST_MEMBER_PREFIX = "guest:";

/* ---------- 포맷 ---------- */

export function formatPollHour(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

/** endHour 는 미포함 경계 */
export function formatPollHourRange(startHour, endHourExclusive) {
  return `${formatPollHour(startHour)}–${formatPollHour(endHourExclusive)}`;
}

export function parseDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatPollDate(dateKey) {
  const date = parseDateKey(dateKey);
  return {
    month: date.getMonth() + 1,
    day: date.getDate(),
    week: WEEK_LABELS[date.getDay()],
    isWeekend: date.getDay() === 0 || date.getDay() === 6,
  };
}

export function formatPollDateShort(dateKey) {
  const { month, day, week } = formatPollDate(dateKey);
  return `${month}/${day} (${week})`;
}

export function formatPollDatesSummary(dates) {
  const keys = Array.isArray(dates) ? dates : [];
  if (keys.length === 0) return "";
  if (keys.length === 1) return formatPollDateShort(keys[0]);
  return `${formatPollDateShort(keys[0])} – ${formatPollDateShort(keys[keys.length - 1])} · ${keys.length}일`;
}

export function getPollDisplayTitle(poll) {
  const title = String(poll?.title ?? "").trim();
  return title || "연습 일정 종합";
}

/* ---------- 상태 ---------- */

export function getPollHours(poll) {
  const start = Number(poll?.startHour ?? POLL_DEFAULT_START_HOUR);
  const end = Number(poll?.endHour ?? POLL_DEFAULT_END_HOUR);
  const hours = [];
  for (let hour = start; hour < end; hour += 1) hours.push(hour);
  return hours;
}

export function isPollPast(poll, now = new Date()) {
  const dates = Array.isArray(poll?.dates) ? poll.dates : [];
  if (dates.length === 0) return true;
  const todayKey = normalizeDateKey(now);
  return dates[dates.length - 1] < todayKey;
}

export function isPollActive(poll) {
  return Boolean(poll) && !poll.closed && !isPollPast(poll);
}

/* ---------- 가능 시간 집합 ---------- */

export function slotKey(dateKey, hour) {
  return `${dateKey}|${hour}`;
}

export function availabilityToSet(availability) {
  const set = new Set();
  for (const item of Array.isArray(availability) ? availability : []) {
    for (const hour of Array.isArray(item?.hours) ? item.hours : []) {
      set.add(slotKey(item.date, Number(hour)));
    }
  }
  return set;
}

export function setToAvailability(set, dates) {
  const byDate = new Map();
  for (const key of set) {
    const [date, hourRaw] = key.split("|");
    const hour = Number(hourRaw);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push(hour);
  }
  return (Array.isArray(dates) ? dates : [])
    .filter((date) => byDate.has(date))
    .map((date) => ({
      date,
      hours: byDate.get(date).sort((a, b) => a - b),
    }));
}

export function countSlots(availability) {
  return (Array.isArray(availability) ? availability : []).reduce(
    (sum, item) => sum + (item?.hours?.length ?? 0),
    0,
  );
}

/** 한 칸이라도 입력한 응답만 집계 대상 */
export function getRespondents(poll) {
  return (Array.isArray(poll?.responses) ? poll.responses : []).filter(
    (response) => countSlots(response.availability) > 0,
  );
}

/**
 * 곡장·부곡장이 정리할 게스트 응답 (들어온 순서). hours: 칠한 칸 수(한 칸 = 1시간).
 * 칸을 안 칠한 게스트도 이름 · 응답 자리를 차지하므로 함께 보여 준다.
 */
export function getGuestResponses(poll) {
  return (Array.isArray(poll?.responses) ? poll.responses : [])
    .filter((response) => response?.kind === "guest")
    .map((response) => ({
      _id: response._id,
      name: response.name,
      hours: countSlots(response.availability),
    }));
}

/** slotKey → 가능 응답 id 목록 */
export function buildPollHeatmap(poll) {
  const respondents = getRespondents(poll);
  const slots = new Map();
  for (const response of respondents) {
    for (const key of availabilityToSet(response.availability)) {
      if (!slots.has(key)) slots.set(key, []);
      slots.get(key).push(response._id);
    }
  }
  let max = 0;
  for (const ids of slots.values()) max = Math.max(max, ids.length);
  return { slots, total: respondents.length, max, respondents };
}

/* ---------- 추천 ---------- */

/** 팀원 중 아직 응답하지 않은 사람 */
export function getPendingTeamMembers(poll, teamMembers) {
  const respondedUserIds = new Set(
    getRespondents(poll)
      .filter((response) => response.userId)
      .map((response) => String(response.userId)),
  );
  return (Array.isArray(teamMembers) ? teamMembers : []).filter(
    (member) => !respondedUserIds.has(String(member?._id ?? member)),
  );
}

/* ---------- 연습 만들기 그리드용 변환 ---------- */

export function getRespondentMemberId(response) {
  return response.kind === "user" && response.userId
    ? String(response.userId)
    : `${GUEST_MEMBER_PREFIX}${response._id}`;
}

export function isGuestMemberId(memberId) {
  return String(memberId).startsWith(GUEST_MEMBER_PREFIX);
}

/**
 * 투표 응답을 TeamPracticeAvailabilityGrid 가 쓰는 형태
 * ({ userId, date, times[48] }) 로 바꾼다.
 * 팀을 나간 사람의 응답은 뺀다 (teamMemberIds: 지금 팀원, 게스트는 그대로).
 */
export function pollToPracticeGridData(poll, teamMemberIds) {
  const teamMembers = new Set(teamMemberIds.map(String));
  const respondents = getRespondents(poll).filter((response) => {
    const id = getRespondentMemberId(response);
    return isGuestMemberId(id) || teamMembers.has(id);
  });
  const members = respondents.map((response) => ({
    _id: getRespondentMemberId(response),
    username:
      response.kind === "guest" ? `${response.name} (게스트)` : response.name,
    guestName: response.kind === "guest" ? response.name : null,
  }));

  const memberSchedules = [];
  for (const response of respondents) {
    const userId = getRespondentMemberId(response);
    for (const item of response.availability ?? []) {
      const times = new Array(48).fill(0);
      for (const hour of item.hours ?? []) {
        if (hour >= 0 && hour < 24) {
          times[hour * 2] = 1;
          times[hour * 2 + 1] = 1;
        }
      }
      memberSchedules.push({ userId, date: item.date, times, category: "poll" });
    }
  }

  return {
    dateKeys: [...(poll?.dates ?? [])],
    hours: getPollHours(poll),
    memberIds: members.map((member) => member._id),
    members,
    memberSchedules,
  };
}

/* ---------- 링크 ---------- */

/** inviteCode 가 있으면 받은 사람이 계정으로 응답하면서 팀에 들어올 수 있다. 없으면 팀원과 게스트만 응답한다 */
export function getPollUrl(pollId, inviteCode = "") {
  if (!pollId) return "";
  return `${window.location.origin}/club/poll/${pollId}${inviteCode ? `/${inviteCode}` : ""}`;
}

/** getInviteCode: 링크에 함께 넣을 팀 초대 값을 준다 (팀원은 useTeamInviteCode, 아니면 받은 링크의 값) */
export async function sharePollLink(poll, teamName, getInviteCode, modal) {
  let url;
  try {
    url = getPollUrl(poll?._id, await getInviteCode());
  } catch {
    await modal("일정 종합 링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    return;
  }
  const title = getPollDisplayTitle(poll);
  const shareData = {
    title: `${teamName ? `${teamName} · ` : ""}${title}`,
    text: `${teamName ? `[${teamName}] ` : ""}가능한 시간을 표시해 주세요 (${formatPollDatesSummary(poll?.dates)})`,
    url,
  };

  if (
    typeof navigator.share === "function" &&
    (!navigator.canShare || navigator.canShare(shareData))
  ) {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    await modal("일정 종합 링크가 복사되었습니다.");
  } catch {
    await modal(`아래 링크를 복사해 보내 주세요.\n\n${url}`);
  }
}

/* ---------- 게스트 자격 (탭 세션 동안만) ---------- */

const GUEST_STORAGE_PREFIX = "manchui.poll.guest.";

export function loadGuestCredentials(pollId) {
  try {
    const raw = sessionStorage.getItem(`${GUEST_STORAGE_PREFIX}${pollId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.name && parsed?.password ? parsed : null;
  } catch {
    return null;
  }
}

export function storeGuestCredentials(pollId, creds) {
  try {
    if (creds) {
      sessionStorage.setItem(
        `${GUEST_STORAGE_PREFIX}${pollId}`,
        JSON.stringify(creds),
      );
    } else {
      sessionStorage.removeItem(`${GUEST_STORAGE_PREFIX}${pollId}`);
    }
  } catch {
    /* 저장 불가 환경은 무시 */
  }
}

/**
 * 여러 일정 종합을 한 표로 합친다 (연습 추가에서 다중 선택).
 * 날짜·시간대는 합집합, 같은 사람의 같은 날 응답은 가능 시간을 합친다.
 */
export function mergePracticeGridData(polls, teamMemberIds) {
  const grids = (Array.isArray(polls) ? polls : [])
    .filter(Boolean)
    .map((poll) => pollToPracticeGridData(poll, teamMemberIds));
  if (grids.length === 0) return null;
  if (grids.length === 1) return grids[0];

  const dateKeys = [...new Set(grids.flatMap((grid) => grid.dateKeys))].sort();
  const allHours = grids.flatMap((grid) => grid.hours);
  const minHour = Math.min(...allHours);
  const maxHour = Math.max(...allHours);
  const hours = [];
  for (let hour = minHour; hour <= maxHour; hour += 1) hours.push(hour);

  const memberById = new Map();
  for (const grid of grids) {
    for (const member of grid.members) {
      if (!memberById.has(member._id)) memberById.set(member._id, member);
    }
  }

  const scheduleByKey = new Map();
  for (const grid of grids) {
    for (const item of grid.memberSchedules) {
      const key = `${item.userId}|${item.date}`;
      const prev = scheduleByKey.get(key);
      if (!prev) {
        scheduleByKey.set(key, { ...item, times: [...item.times] });
        continue;
      }
      prev.times = prev.times.map((value, index) => (value || item.times[index] ? 1 : 0));
    }
  }

  const members = [...memberById.values()];
  return {
    dateKeys,
    hours,
    memberIds: members.map((member) => member._id),
    members,
    memberSchedules: [...scheduleByKey.values()],
  };
}
