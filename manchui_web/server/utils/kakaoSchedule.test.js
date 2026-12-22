const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseChannelUrl, parsePosts, readRoomDay } = require("./kakaoSchedule");
const { isRangeFree } = require("./roomFinder");

const post = (title, v, extra = {}) => ({ title, contents: [{ t: "text", v }], updated_at: 1797787788000, ...extra });
const WEEK_803 = "[ 21일 월요일 ]\n13-15시 김** 님\n15-16시 이** 님\n\n\n[ 22일 화요일 ]\n\n\n[ 26일 토요일 ]\n21-23시 J*** 님\n\n[ 27일 일요일 ]\n\n\n------------------------------------------";
const posts = parsePosts({
  items: [
    { title: "📣 쿠폰적립 종료 안내", contents: [] },
    post("👟 803 👟 12/21 - 12/27  스케줄", WEEK_803),
    post("🩰 Blanc 🩰 12/21 - 12/27  스케줄", "[ 21일 월요일 ]\n18-19시 장** 님\n19-22시 이** 님\n[ 22일 화요일 ]\n"),
  ],
});
const free = (list, room, date, from, to) => isRangeFree(readRoomDay(list, room, date).slots, from * 60, to * 60);

test("채널 주소에서 id 만 뽑는다", () => {
  assert.equal(parseChannelUrl("https://pf.kakao.com/_YivuK/posts"), "_YivuK");
  assert.equal(parseChannelUrl("http://pf.kakao.com/_YivuK"), "_YivuK");
  assert.equal(parseChannelUrl("https://pf.kakao.com.evil.com/_YivuK"), null);
  assert.equal(parseChannelUrl("https://pf.kakao.com/robots.txt"), null);
  assert.equal(parseChannelUrl("803"), null);
});

test("적힌 시간은 예약 있음, 나머지는 비어 있음. 방마다 다른 글을 읽는다", () => {
  assert.equal(free(posts, "803", "2026-12-21", 13, 15), false);
  assert.equal(free(posts, "803", "2026-12-21", 15, 17), false);
  assert.equal(free(posts, "803", "2026-12-21", 16, 18), true);
  assert.equal(free(posts, "803", "2026-12-21", 19, 21), true);
  assert.equal(free(posts, "blanc", "2026-12-21", 19, 21), false);
  assert.equal(free(posts, "803", "2026-12-22", 0, 24), true);
  assert.equal(readRoomDay(posts, "803", "2026-12-22").updatedAt, 1797787788000);
});

test("글에 없는 날짜 · 방, 요일이 다른 옛 글은 빈 방으로 보지 않는다", () => {
  for (const [room, date] of [["803", "2026-12-28"], ["없는방", "2026-12-21"], ["803", "2025-12-21"], ["803", "2026-12-24"]]) {
    assert.throws(() => readRoomDay(posts, room, date), { kind: "empty" });
  }
  // 제목의 날짜 숫자는 방 이름이 아니다
  assert.throws(() => readRoomDay(posts, "21", "2026-12-21"), { kind: "empty" });
});

test("읽지 못한 줄이 있으면 오류로 끝내고 이름을 담지 않는다", () => {
  for (const line of ["저녁 김** 님", "휴무", "19-21 김** 님", "19-21시 30분 김** 님", "19-21시반 김** 님", "25-27시 김** 님"]) {
    const list = parsePosts({ items: [post("803 12/21 - 12/27", `[ 21일 월요일 ]\n${line}`)] });
    assert.throws(
      () => readRoomDay(list, "803", "2026-12-21"),
      (error) => error.kind === "format" && !error.message.includes("김"),
    );
  }
  assert.throws(() => parsePosts({ data: [] }), { kind: "format" });
});

test("자정을 넘긴 예약과 30분 단위, 해를 넘기는 주", () => {
  const list = parsePosts({
    items: [post("803 12/28 ~ 1/3", "[ 31일 목요일 ]\n22-02시 김** 님\n[ 1일 금요일 ]\n19:30-21시 이** 님\n")],
  });
  assert.equal(free(list, "803", "2026-12-31", 22, 24), false);
  assert.equal(free(list, "803", "2027-01-01", 1, 3), false);
  assert.equal(free(list, "803", "2027-01-01", 2, 4), true);
  assert.equal(free(list, "803", "2027-01-01", 18, 19), true);
  assert.equal(free(list, "803", "2027-01-01", 19, 20), false);
});
