/** 동아리방 도우미의 뜻 찾기 단위 테스트 (Node 기본 테스트 도구). 실행: npm test */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { CLUB_CLIPS } from "./clubClips.js";
import { CLUB_RULES } from "./clubRules.js";
import { HOW, SPOTS, TOPICS, findTopics, forTeam, fromTeam, suggestTopics, topicOf } from "./clubTopics.js";

/** data-spot="이름" · spot={고르는 식} · 하단 탭 목록의 spot: "이름" 에 적힌 이름들 @param {string} code */
function spotsIn(code) {
  const words = [...code.matchAll(/(?:data-spot|\bspot)(?:=|: )"([^"]+)"/g)].map(([, plain]) => plain);
  for (const { 0: start, index } of code.matchAll(/(?:data-spot|\bspot)=\{/g)) {
    let [end, depth] = [index + start.length, 1];
    for (; depth > 0; end += 1) depth += code[end] === "{" ? 1 : code[end] === "}" ? -1 : 0;
    // 견주는 말(=== "home")은 이름이 아니다
    const made = code.slice(index + start.length, end - 1).replace(/[!=]== "[^"]*"/g, "");
    words.push(...[...made.matchAll(/"([^"]*)"/g)].map(([, word]) => word), ...(/^`(.*)`$/.exec(made.replace(/\$\{[^}]*\}/g, " "))?.slice(1) ?? []));
  }
  return words.flatMap((one) => one.split(" ")).filter(Boolean);
}
const first = (q) => findTopics(q).topics[0]?.id;

describe("동아리방 도우미", () => {
  test("길은 모두 아는 자리로만 되어 있다", () => {
    for (const { id, path } of TOPICS) for (const spot of path) assert.ok(spot in SPOTS, `${id}: ${spot}`);
    assert.equal(new Set(TOPICS.map((one) => one.id)).size, TOPICS.length);
    for (const { id, path } of TOPICS) assert.equal(new Set(path).size, path.length, id);
    for (const spot of Object.keys(HOW)) assert.ok(spot in SPOTS, spot);
    const { first: firsts, pass, menu, stay } = CLUB_RULES;
    for (const spot of [firsts, pass, menu, stay].flatMap((names) => [...names])) assert.ok(spot in SPOTS, spot);
  });

  test("안내할 자리는 모두 화면에 적혀 있고, 화면에 적힌 자리는 모두 아는 자리다", async () => {
    const root = new URL("../", import.meta.url);
    const names = (await readdir(root, { recursive: true })).filter((name) => /\.jsx$/.test(name) && !/^Team[\\/]Formation[\\/]/.test(name));
    const code = (await Promise.all(names.map((name) => readFile(new URL(name.replaceAll("\\", "/"), root), "utf8")))).join("\n");
    const marks = new Set(spotsIn(code));
    for (const spot of new Set(TOPICS.flatMap(({ path }) => path))) assert.ok(marks.has(spot), `화면에 없는 자리: ${spot}`);
    for (const mark of marks) assert.ok(mark in SPOTS, `모르는 자리: ${mark}`);
  });

  test("모두 설명이 있고, 말풍선 두 줄에 들어간다", () => {
    for (const { id, say, end, clip } of TOPICS) {
      for (const words of [say, end ?? say]) {
        assert.ok(words.length >= 6 && words.length <= 36, `${id}: ${words}`);
        assert.ok(!/요$/.test(words), `${id}: ${words}`);
      }
      if (clip) assert.ok(clip in CLUB_CLIPS, `${id}: ${clip}`);
    }
    for (const words of Object.values(HOW)) assert.ok(words.length <= 36, words);
  });

  test("이름을 그대로 적으면 그 하나를 확실하게 찾는다", () => {
    for (const { id, name } of TOPICS) {
      const { sure, topics } = findTopics(name);
      assert.deepEqual([sure, topics[0]?.id], [true, id], name);
    }
  });

  test("말하듯 물어도 찾는다", () => {
    const asks = {
      // 연습 일정
      "연습 잡는 법": "plan",
      "연습 일정 어떻게 잡아요?": "plan",
      "일정 잡고 싶어": "plan",
      "연습 시간 정하기": "plan",
      "투표 만들기": "poll-new",
      투표: "poll-new",
      "웬투밋": "poll-new",
      "when2meet": "poll-new",
      "일정 조율하고 싶어요": "poll-new",
      "팀원들 되는 시간 모으기": "poll-new",
      "투표 링크 다시 보내기": "poll-share",
      "내 시간 어디서 입력해?": "answer",
      "투표하기": "answer",
      "누가 응답 안 했어": "poll-who",
      "투표 마감": "poll-close",
      "다시 열기": "poll-reopen",
      "마감 취소": "poll-reopen",
      "연습 추가하려면": "practice-add",
      "연습 확정": "practice-add",
      "투표 없이 연습 만들기": "practice-manual",
      "연습 장소 바꾸기": "practice-place",
      "장소 정하고 싶어": "practice-place",
      "연습 시간 바꾸기": "practice-time",
      "연습 취소": "practice-delete",
      "연습 일정 공유": "practice-share",
      "연습 일정 보기": "practice-see",
      "일정 확인": "practice-see",
      "이번주 연습": "practice-see",
      "연습 언제야": "practice-see",
      "일정 입력하기": "answer",
      "가능한 시간 입력하기": "answer",
      "모두 되는 시간 보기": "poll-table",
      "다같이 되는 시간 찾기": "poll-table",
      "애들 시간 다 모였는데 어떻게 해": "practice-add",
      // 팀
      "팀원 초대": "invite",
      "팀 초대하는 법": "invite",
      "초대 링크": "invite",
      "친구 부르고 싶어": "invite",
      "팀원 추가하기": "invite",
      "초대 링크 다시 만들기": "invite-renew",
      "링크 어떻게 보내": "poll-share",
      "초대 링크 받았는데 어떻게 들어가": "join",
      "팀 가입": "join",
      "팀장 바꾸기": "transfer",
      "리더 넘기기": "transfer",
      "부팀장 정하기": "co-leader",
      "팀원 내보내기": "kick",
      "팀 이름 바꾸기": "team-edit",
      "팀 색깔": "team-color",
      "팀 나가고 싶어": "team-quit",
      // 예약 · 추천 · 내 정보
      "동방 예약": "reserve",
      "예약 취소하기": "reserve-mine",
      "빈 연습실 찾기": "rooms-find",
      "동아리방 어디 있어?": "map",
      "노래 추천하기": "recommend-new",
      "좋아요한 추천": "likes",
      "스크랩한 추천": "scraps",
      "찜한 노래": "scraps",
      "프사 바꾸기": "photo",
      "비번 변경": "password",
      "다크모드": "theme",
      "앱 설치": "install",
      "도우미 끄기": "jelly",
      "회원 탈퇴": "leave",
    };
    const wrong = Object.entries(asks).filter(([q, id]) => first(q) !== id).map(([q, id]) => `${q}: ${first(q)} (${id})`);
    assert.deepEqual(wrong, []);
  });

  test("치는 동안에도 알맞은 것을 먼저 권한다", () => {
    const typing = (q) => suggestTopics(q).map((one) => one.id);
    assert.equal(typing("초대")[0], "invite");
    assert.ok(typing("연습").includes("plan"), typing("연습").join());
    assert.ok(typing("일정").includes("plan"), typing("일정").join());
    assert.ok(typing("투").includes("poll-new"), typing("투").join());
  });

  test("팀을 정하면 그 팀의 카드를 거친다", () => {
    const { path, names } = forTeam(topicOf("poll-new"), { _id: "t1", name: "네온 스텝" });
    assert.deepEqual(path.slice(0, 2), ["tab-team", "card-t1"]);
    assert.equal(names["card-t1"], "네온 스텝");
  });
  test("다른 팀의 화면에서는 그 팀의 화면부터 연다", () => {
    const { path, from, fromName } = fromTeam(topicOf("poll-new"), { _id: "t1", name: "네온 스텝" });
    assert.equal(fromName, "네온 스텝");
    assert.equal(from, "/club/team/t1");
    assert.deepEqual(path.slice(0, 3), ["team-back", "practice-tab", "poll-new"]);
  });
});
