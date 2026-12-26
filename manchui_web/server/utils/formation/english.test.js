/** 영어 안내문 표가 라우트의 글과 맞는지. 라우트에 글을 더하거나 고치면 english.js 에도 적는다 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readdirSync, readFileSync } = require("node:fs");
const path = require("node:path");
const { WORDS, english, inLang } = require("./english");

const ROOT = path.join(__dirname, "../..");
const list = (dir) => readdirSync(path.join(ROOT, dir)).filter((name) => !/\.test\.js$|^english\.js$/.test(name)).map((name) => `${dir}/${name}`);
/** 대형 서비스의 안내문이 나오는 곳 */
const FILES = [
  ...list("routes/choreography"),
  ...list("utils/formation"),
  "routes/assets.js",
  "routes/formationAuth.js",
  "middleware/requireFormationAuth.js",
  "middleware/lastError.js",
  "services/socialLogin.js",
  "utils/http.js",
];
/** 다른 서비스의 글도 함께 있는 파일(rateLimits.js)에서 대형에 나오는 것 */
const SHARED = ["요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."];
/** 저장만 하는 글. 앱 · 웹이 보일 때 옮긴다 */
const STORED = ["되돌리기 전"];

const hangul = /[가-힣]/;
/** 값이 들어가는 자리는 이름이 달라도 같게 본다 */
const shape = (text) => text.replace(/\$?\{[^}]*\}/g, "{}");
const written = new Map(SHARED.map((text) => [text, "middleware/rateLimits.js"]));
for (const file of FILES) {
  const source = readFileSync(path.join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  for (const [, plain, filled] of source.matchAll(/"((?:[^"\\\n]|\\.)*)"|`([^`]*)`/g)) {
    // 화면 하나를 통째로 적은 글(html)에서는 그 안에 든 글만 본다: 위의 "…" 로 따로 잡힌다
    const text = plain ?? filled;
    if (hangul.test(text) && !text.includes("<")) written.set(shape(text), file);
  }
}

test("라우트의 글이 모두 있다", () => {
  assert.ok(written.size > 80, `글을 ${written.size}개만 찾았다`);
  const known = new Set([...Object.keys(WORDS), ...STORED].map(shape));
  assert.deepEqual([...written].filter(([text]) => !known.has(text)), []);
  assert.ok(readFileSync(path.join(ROOT, "middleware/rateLimits.js"), "utf8").includes(SHARED[0]));
});

test("쓰지 않는 글이 없다", () => {
  const html = readFileSync(path.join(__dirname, "appReturn.js"), "utf8") + readFileSync(path.join(ROOT, "routes/formationAuth.js"), "utf8");
  assert.deepEqual(Object.keys(WORDS).filter((text) => !written.has(shape(text)) && !html.includes(`inLang(lang, "${text}")`)), []);
});

test("영어 글에 한글이 없고 값의 자리가 같다", () => {
  const names = (text) => [...new Set(text.match(/\{\w+\}/g))].sort().join();
  assert.deepEqual(Object.entries(WORDS).filter(([korean, line]) => hangul.test(line) || names(korean) !== names(line)), []);
});

test("값이 든 글을 옮긴다", () => {
  assert.equal(english("대형은 팀당 100개까지 만들 수 있어요."), "A team can have up to 100 projects.");
  assert.equal(english("대형은 200개까지 만들 수 있어요."), "A project can have up to 200 formations.");
  assert.equal(english("카카오 로그인을 아직 쓸 수 없어요."), "Kakao sign-in isn't available yet.");
  assert.equal(english("이 이메일은 구글로 가입한 계정이에요. 구글로 로그인해 주세요."), "This email is registered with Google. Please sign in with Google.");
  assert.equal(english("지원하는 음원 형식: mp3, m4a"), "Supported audio formats: mp3, m4a");
  assert.equal(english("표에 없는 글"), "표에 없는 글");
  assert.equal(english("constructor"), "constructor");
  assert.equal(inLang("ko", "삭제했어요."), "삭제했어요.");
  assert.equal(inLang(undefined, "삭제했어요."), "삭제했어요.");
});
