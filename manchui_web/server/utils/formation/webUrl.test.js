const { test } = require("node:test");
const assert = require("node:assert/strict");
const { formationUrl } = require("./webUrl");
const { allowedReturn } = require("./appReturn");

test("대형 웹을 옮기기 전에는 동아리방 사이트 안, 옮긴 뒤에는 새 주소를 쓴다", () => {
  const club = { CLIENT_URL: "https://club.example/" };
  const moved = { ...club, FORMATION_WEB_URL: " https://form.example/ " };
  assert.equal(formationUrl("/me/1?key=a", {}), "");
  assert.equal(formationUrl("/me/1?key=a", club), "https://club.example/formation/me/1?key=a");
  assert.equal(formationUrl("/me/1?key=a", moved), "https://form.example/me/1?key=a");

  // 옮긴 뒤에도 예전 주소로 연 화면의 로그인은 돌아갈 수 있다
  for (const url of ["https://form.example/auth", "https://club.example/formation/auth"]) assert.equal(allowedReturn(url, moved), url);
  assert.equal(allowedReturn("https://form.example/auth", club), null);
  assert.equal(allowedReturn("https://form.example/formation/auth", moved), null);
});
