const test = require("node:test");
const assert = require("node:assert/strict");
const { guestResponseMatch } = require("./pollGuests");

test("게스트 응답만 고른다", () => {
  assert.deepEqual(guestResponseMatch("5f1d7f9b2c3a4b5c6d7e8f91"), {
    _id: "5f1d7f9b2c3a4b5c6d7e8f91",
    kind: "guest",
  });
  assert.equal(guestResponseMatch("5F1D7F9B2C3A4B5C6D7E8F91")?.kind, "guest");
});

test("id 모양이 아니면 아무것도 고르지 않는다", () => {
  for (const value of [
    "",
    "abc",
    "5f1d7f9b2c3a4b5c6d7e8f9", // 23자
    "5f1d7f9b2c3a4b5c6d7e8f91a", // 25자
    "zz1d7f9b2c3a4b5c6d7e8f91",
    undefined,
    null,
    ["5f1d7f9b2c3a4b5c6d7e8f91"],
    { $ne: null },
  ]) {
    assert.equal(guestResponseMatch(value), null);
  }
});
