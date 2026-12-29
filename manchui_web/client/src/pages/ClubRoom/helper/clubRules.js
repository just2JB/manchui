/** 동아리방에서 버튼을 가리킬 때 따를 규칙. 말을 걸어 시작하는 안내에도 있어야 해서 나중에 받는 꾸러미(clubPack.js)와 따로 둔다 @type {import("../../Formation/helper/pack").Rules} */
export const CLUB_RULES = {
  first: new Set(["team-card", "lead-card", "main-card", "member-card", "practice-row", "practice-bare", "poll-past", "member-more"]),
  pass: new Set(["team-back", "practice-tab", "poll-past", "poll-mine-tab", "poll-me", "practice-manual", "manual-add", "practice-more", "practice-bare", "reserve-club"]),
  menu: new Set(["tab-home", "tab-team", "tab-reservation", "tab-recommend", "tab-mypage", "team-back"]),
  stay: new Set(["team-name", "poll-dates", "poll-mine", "practice-cells", "reserve-hours", "reserve-team"]),
  page: true,
};
