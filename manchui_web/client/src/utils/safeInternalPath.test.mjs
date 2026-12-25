import test from "node:test";
import assert from "node:assert/strict";
import { safeInternalPath } from "./safeInternalPath.js";

test("이 사이트 안의 주소는 그대로", () => {
  for (const path of ["/", "/club", "/club/mypage/profile?tab=1#top", "/formation/me/64b0c0ffee?key=a_b-c", "/club/archive/한글 이름"]) {
    assert.equal(safeInternalPath(path), path);
  }
  assert.equal(safeInternalPath(encodeURIComponent("/club?x=1")), "/club?x=1");
});

test("다른 사이트로 읽히는 주소는 쓰지 않는다", () => {
  const bad = [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/%09/evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    "%",
    "club",
    "",
    null,
    undefined,
    ["/club"],
  ];
  for (const path of bad) assert.equal(safeInternalPath(path, "/formation"), "/formation", String(path));
});
