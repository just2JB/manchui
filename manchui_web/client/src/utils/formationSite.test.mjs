import assert from "node:assert/strict";
import { test } from "node:test";
import { movedTo } from "./formationSite.js";

const SITE = "https://form.example";
const moved = (pathname, search = "", state = null) => movedTo({ pathname, search, state }, "light", SITE);

test("대형 주소는 앞의 /formation 만 떼고, 동아리방의 로그인으로 들어가는 주소를 준다", () => {
  const { url, enterUrl } = moved("/formation/team/t1/c1", "?mode=edit", { back: "/club/team/t1?tab=formation", isNew: true });
  assert.equal(url, "https://form.example/team/t1/c1?mode=edit");
  const enter = new URL(enterUrl("a.b+c"));
  assert.equal(enter.origin + enter.pathname, "https://form.example/enter");
  assert.deepEqual(Object.fromEntries(enter.searchParams), {
    to: "/team/t1/c1?mode=edit",
    theme: "light",
    back: "/club/team/t1?tab=formation",
    new: "1",
  });
  assert.equal(new URLSearchParams(enter.hash.slice(1)).get("ticket"), "a.b+c");
  const home = moved("/formation/team/t1/c1", "", { back: "/club" }).enterUrl("x");
  assert.equal(new URL(home).searchParams.get("back"), "/club");
  assert.equal(moved("/formation").url, "https://form.example/");
  assert.equal(moved("/formation/me/m1", "?key=k").url, "https://form.example/me/m1?key=k");
});

test("동아리방 밖에서 연 대형은 돌아갈 곳을 적지 않는다", () => {
  for (const state of [null, {}, { back: "/formation" }]) {
    assert.deepEqual([...new URL(moved("/formation/me/m1", "", state).enterUrl("x")).searchParams.keys()], ["to", "theme"]);
  }
});

test("소개 · 약관은 로그인 없이 바로, 로그인 화면은 새 웹의 처음 화면으로", () => {
  assert.deepEqual(moved("/formation/privacy", "?lang=en"), { url: "https://form.example/privacy?lang=en", enterUrl: null });
  assert.equal(moved("/formation/about/").enterUrl, null);
  const login = moved("/formation/login", "?from=%2Fformation%2Ftrash");
  assert.equal(login.url, "https://form.example/");
  assert.equal(new URL(login.enterUrl("x")).searchParams.get("to"), "/");
});
