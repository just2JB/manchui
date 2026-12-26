const test = require("node:test");
const assert = require("node:assert/strict");
const { readViolations, createDedupe } = require("./cspReport");

const SITE = "https://www.example.com";
const ID = "6650f1c2a9b8c7d6e5f40312";
const POLICY = "default-src 'self'; script-src 'self'; report-uri /api/csp-report; report-to csp-endpoint";

/** report-uri 모양 한 건 */
const legacy = (fields) => ({
  "csp-report": { "effective-directive": "img-src", "document-uri": `${SITE}/`, "original-policy": POLICY, ...fields },
});

test("report-uri 모양: 규칙 · 막힌 곳(origin 만) · 화면 경로(? · # 뒤 없이) · 파일:줄", () => {
  const body = {
    "csp-report": {
      "document-uri": `${SITE}/club/team/${ID}?ticket=secret#frag`,
      referrer: "",
      "violated-directive": "script-src-elem",
      "effective-directive": "script-src-elem",
      "original-policy": POLICY,
      disposition: "enforce",
      "blocked-uri": "https://evil.example.net/path/x.js?token=abc",
      "line-number": 12,
      "column-number": 3,
      "source-file": `${SITE}/assets/index-BWq3x9Zk.js?v=2`,
      "status-code": 200,
      "script-sample": "",
    },
  };
  assert.deepEqual(readViolations(body), [
    "script-src-elem https://evil.example.net · /club/team/:id · /assets/index-BWq3x9Zk.js:12",
  ]);
});

test("예전 브라우저의 violated-directive 는 규칙 이름만 쓴다", () => {
  const body = { "csp-report": { "violated-directive": "img-src 'self' data:", "document-uri": `${SITE}/join`, "blocked-uri": "http://cdn.example.org/a.png" } };
  assert.deepEqual(readViolations(body), ["img-src http://cdn.example.org · /join"]);
});

test("Reporting API 모양: 여러 건 묶음에서 csp-violation 만, 다른 사이트 파일은 origin 까지", () => {
  const page = `${SITE}/formation/me/${ID}?code=abc`;
  const body = [
    { type: "deprecation", url: `${SITE}/`, body: { id: "x", message: "곧 없어지는 기능" } },
    {
      type: "csp-violation",
      age: 10,
      url: page,
      user_agent: "Mozilla/5.0",
      body: {
        blockedURL: "inline",
        columnNumber: 39,
        disposition: "enforce",
        documentURL: page,
        effectiveDirective: "style-src-attr",
        lineNumber: 121,
        originalPolicy: POLICY,
        referrer: "",
        sample: "color: red",
        sourceFile: page,
        statusCode: 200,
      },
    },
    {
      type: "csp-violation",
      url: `${SITE}/club`,
      body: {
        blockedURL: "https://dapi.kakao.com/v2/maps/sdk.js?appkey=KEY",
        effectiveDirective: "script-src-elem",
        sourceFile: "https://t1.daumcdn.net/mapjsapi/js/main/4.4.14/kakao.js?x=1",
        lineNumber: 1,
      },
    },
  ];
  assert.deepEqual(readViolations(body), [
    "style-src-attr inline · /formation/me/:id · /formation/me/:id:121",
    "script-src-elem https://dapi.kakao.com · /club · https://t1.daumcdn.net/mapjsapi/js/main/4.4.14/kakao.js:1",
  ]);
});

test("확장 프로그램이 일으킨 위반은 남기지 않는다", () => {
  assert.deepEqual(readViolations(legacy({ "blocked-uri": "chrome-extension://abcdef/inject.js" })), []);
  assert.deepEqual(readViolations(legacy({ "blocked-uri": "safari-web-extension://x/y.js" })), []);
  assert.deepEqual(readViolations(legacy({ "blocked-uri": "inline", "source-file": "moz-extension://1234/content.js" })), []);
  assert.deepEqual(readViolations(legacy({ "blocked-uri": "inline", "source-file": "chrome-extension" })), []);
  const ext = [{ type: "csp-violation", url: `${SITE}/`, body: { effectiveDirective: "img-src", blockedURL: "ms-browser-extension://a/b.png" } }];
  assert.deepEqual(readViolations(ext), []);
  assert.equal(readViolations(legacy({ "blocked-uri": "inline", "source-file": `${SITE}/assets/a.js` })).length, 1);
});

test("막힌 것: data: · blob: 은 이름만, inline · eval 은 그대로, 비었으면 -, 모르는 말은 ?", () => {
  const one = (blocked) => readViolations(legacy({ "blocked-uri": blocked }))[0];
  assert.equal(one("data:image/png;base64,AAAA"), "img-src data · /");
  assert.equal(one(`blob:${SITE}/0d2c9b1e`), "img-src blob · /");
  assert.equal(one("eval"), "img-src eval · /");
  assert.equal(one(""), "img-src - · /");
  assert.equal(one("wss://socket.example.com/live?token=x"), "img-src wss://socket.example.com · /");
  assert.equal(one("bad value"), "img-src ? · /");
});

test("받은 글자가 로그에 그대로 들어가지 않는다 (줄바꿈 · 긴 값)", () => {
  const [line] = readViolations({
    "csp-report": {
      "effective-directive": "script-src\nFORGED",
      "document-uri": `${SITE}/a\nb/${"x".repeat(300)}?q=1`,
      "blocked-uri": "x\ny",
      "source-file": `${SITE}/s.js\r\nFORGED`,
      "line-number": "12",
    },
  });
  // 줄바꿈은 빠지고 한 줄로 남는다
  assert.doesNotMatch(line, /[\r\n]/);
  assert.ok(line.length < 260);
  assert.match(line, /^script-src \? · \/ab\/x+… · \/s\.jsFORGED:12$/);
});

test("모양이 다른 본문은 조용히 버린다", () => {
  const odd = [
    undefined,
    null,
    "text",
    42,
    {},
    [],
    [null, "x", 1],
    { "csp-report": "x" },
    { "csp-report": {} },
    [{ type: "csp-violation" }],
    [{ type: "csp-violation", body: "x" }],
  ];
  for (const body of odd) assert.deepEqual(readViolations(body), [], JSON.stringify(body));
});

test("한 묶음은 20건까지만 읽는다", () => {
  const many = Array.from({ length: 50 }, (_, i) => ({
    type: "csp-violation",
    url: `${SITE}/p${i}`,
    body: { effectiveDirective: "img-src", blockedURL: `https://img${i}.example.com/a.png` },
  }));
  assert.equal(readViolations(many).length, 20);
});

test("같은 줄은 정한 시간 동안 한 번만, 개수를 넘으면 오래된 것부터 잊는다", () => {
  const TEN_MINUTES = 10 * 60 * 1000;
  const isNew = createDedupe({ ttlMs: TEN_MINUTES, max: 2 });
  assert.equal(isNew("a", 0), true);
  assert.equal(isNew("a", 1000), false);
  assert.equal(isNew("a", TEN_MINUTES - 1), false);
  assert.equal(isNew("a", TEN_MINUTES), true);

  assert.equal(isNew("b", TEN_MINUTES + 1), true);
  assert.equal(isNew("c", TEN_MINUTES + 2), true); // 셋째가 들어오며 가장 오래된 a 를 잊는다
  assert.equal(isNew("b", TEN_MINUTES + 3), false);
  assert.equal(isNew("c", TEN_MINUTES + 3), false);
  assert.equal(isNew("a", TEN_MINUTES + 4), true);
});

test("화면 경로에 든 팀 초대 값은 기록하지 않는다", () => {
  const code = "0a1b2c3d4e5f60718293";
  for (const path of [`/club/team/join/${ID}/${code}`, `/club/poll/${ID}/${code}`]) {
    const [line] = readViolations(legacy({ "document-uri": SITE + path, "blocked-uri": "inline" }));
    assert.equal(line.includes(code), false);
    assert.match(line, /:id\/:id/);
  }
});
