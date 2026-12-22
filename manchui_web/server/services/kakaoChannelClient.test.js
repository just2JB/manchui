const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createKakaoChannelClient } = require("./kakaoChannelClient");

const DATE = "2026-12-21";
const body = {
  items: ["803", "Blanc"].map((name) => ({
    title: `${name} 12/21 - 12/27`,
    contents: [{ t: "text", v: "[ 21일 월요일 ]\n13-15시 김** 님" }],
  })),
};
const ok = { ok: true, status: 200, json: async () => body };

test("방이 여러 개여도 채널은 3분에 한 번만 묻는다", async () => {
  let calls = 0;
  let time = 0;
  const client = createKakaoChannelClient({ now: () => time, fetchImpl: async () => (calls++, ok) });
  await Promise.all([client.fetchSchedule("_a", "803", DATE), client.fetchSchedule("_a", "Blanc", DATE)]);
  assert.equal(calls, 1);
  time = 4 * 60 * 1000;
  await client.fetchSchedule("_a", "803", DATE);
  assert.equal(calls, 2);
});

test("막히면 10분 쉬고, 실패는 저장하지 않는다", async () => {
  let calls = 0;
  let time = 0;
  const replies = [{ ok: false, status: 500 }, { ok: false, status: 429 }, ok];
  const client = createKakaoChannelClient({ now: () => time, fetchImpl: async () => replies[calls++] });
  await assert.rejects(client.fetchSchedule("_a", "803", DATE), { kind: "network" });
  await assert.rejects(client.fetchSchedule("_a", "803", DATE), { kind: "blocked" });
  await assert.rejects(client.fetchSchedule("_a", "803", DATE), { kind: "blocked" });
  assert.equal(calls, 2);
  time = 11 * 60 * 1000;
  assert.equal((await client.fetchSchedule("_a", "803", DATE)).slots.length, 48);
});

test("JSON 이 아니면 형식 오류", async () => {
  const client = createKakaoChannelClient({
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => JSON.parse("<html>") }),
  });
  await assert.rejects(client.fetchSchedule("_a", "803", DATE), { kind: "format" });
});
