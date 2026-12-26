import assert from "node:assert/strict";
import { test } from "node:test";
import { firstLang } from "./firstLang.js";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36";
const visit = (more) => firstLang({ search: "", saved: null, languages: ["ko-KR", "en-US"], userAgent: CHROME, ...more });

test("고르지 않았으면 브라우저의 말, 우리에게 없는 말이면 영어", () => {
  assert.equal(visit(), "ko");
  assert.equal(visit({ languages: ["en-GB", "ko"] }), "en");
  assert.equal(visit({ languages: ["ja-JP"] }), "en");
});

test("골라 둔 말이 브라우저의 말보다 먼저다. 모르는 값은 없는 것으로 본다", () => {
  assert.equal(visit({ saved: "en" }), "en");
  assert.equal(visit({ saved: "xx" }), "ko");
});

test("주소의 ?lang= 이 가장 먼저다", () => {
  assert.equal(visit({ search: "?lang=en", saved: "ko" }), "en");
  assert.equal(visit({ search: "?from=/formation&lang=ko", saved: "en" }), "ko");
  assert.equal(visit({ search: "?lang=__proto__", saved: "en" }), "en");
});

test("검색 로봇에는 한국어, 영어 주소로 오면 영어", () => {
  const userAgent = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  assert.equal(visit({ userAgent, languages: ["en-US"] }), "ko");
  assert.equal(visit({ userAgent, languages: ["en-US"], search: "?lang=en" }), "en");
});
