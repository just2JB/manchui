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
  for (const line of ["저녁 김** 님", "휴무", "19-21 김** 님", "19-21시 30분 김** 님", "19-21시반 김** 님", "25-27시 김** 님", "13-15시, 17-19시 김** 님", "13-15시 김** 님 (15-17시 연장)", "13-15시 / 19시~21시 김** 님"]) {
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

test("제목에 다른 방 이름이 같이 있거나 이름이 일부만 겹치는 글은 쓰지 않는다", () => {
  const day = (line) => `[ 21일 월요일 ]\n${line}`;
  const list = parsePosts({
    items: [
      post("댄스스튜디오 803 Blanc 12/21 - 12/27", day("9-10시 김** 님")),
      post("1803 12/21 - 12/27", day("10-11시 김** 님")),
      post("803 12/21 - 12/27", day("19-21시 김** 님")),
    ],
  });
  const slots = readRoomDay(list, "803", "2026-12-21", ["803", "Blanc"]).slots;
  assert.equal(isRangeFree(slots, 19 * 60, 21 * 60), false);
  assert.equal(isRangeFree(slots, 9 * 60, 11 * 60), true);
  assert.throws(() => readRoomDay(list, "Blanc", "2026-12-21", ["803", "Blanc"]), { kind: "empty" });
  // 방 이름이 다른 방 이름을 품고 있으면 긴 이름의 글은 그 방 것이다
  const both = readRoomDay(list, "803 Blanc", "2026-12-21", ["803", "803 Blanc"]).slots;
  assert.equal(isRangeFree(both, 9 * 60, 10 * 60), false);
});

test("구분선 아래에 예약이 또 있으면 빈 방으로 보지 않는다. 안내 글은 괜찮다", () => {
  const list = (tail) => parsePosts({ items: [post("803 12/21 - 12/27", `[ 21일 월요일 ]\n13-15시 김** 님\n-----\n${tail}`)] });
  assert.throws(() => readRoomDay(list("19-21시 이** 님"), "803", "2026-12-21"), { kind: "format" });
  assert.equal(free(list("예약은 채팅으로 문의해 주세요"), "803", "2026-12-21", 19, 21), true);
  assert.equal(free(list("[ 22일 화요일 ]\n19-21시 이** 님"), "803", "2026-12-21", 19, 21), true);
});

test("전날 글이 없으면 새벽은 비어 있다고 하지 않는다", () => {
  const monday = readRoomDay(posts, "803", "2026-12-21");
  assert.equal(monday.unsureUntil, 6 * 60);
  assert.equal(isRangeFree(monday.slots, 60, 180), false);
  assert.equal(isRangeFree(monday.slots, 6 * 60, 8 * 60), true);
  assert.equal(readRoomDay(posts, "803", "2026-12-22").unsureUntil, 0);
});
