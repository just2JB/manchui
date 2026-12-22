const { test } = require("node:test");
const assert = require("node:assert/strict");
const { bookingMessage } = require("./bookingMessage");
const { STUDIO_PRESETS } = require("./studioPresets");

const when = { date: "2026-12-23", startHour: 16, endHour: 18, room: "E10", people: 10 };

test("예약 문자 양식을 채운다", () => {
  const template = STUDIO_PRESETS.find(({ name }) => name === "이젠스튜디오 중앙점").bookingText;
  assert.equal(bookingMessage(template, when), "12/23(수) 16-18시 중앙 E10 10명");
  assert.equal(bookingMessage("안녕하세요 만취입니다.\n{날짜} {방} {없는칸}", when), "안녕하세요 만취입니다.\n12/23(수) E10 {없는칸}");
  // 방 이름의 특수 글자를 그대로 쓴다
  assert.equal(bookingMessage("{방}", { ...when, room: "$& {인원}" }), "$& {인원}");
  assert.equal(bookingMessage("", when), "");
});
