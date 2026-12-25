const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cspReport = require("./cspReport");

const SITE = "https://www.example.com";

/** index.js 처럼 전역 JSON 파서보다 먼저 붙인 서버. 시험마다 방문자 IP 를 달리해 요청 제한이 섞이지 않게 한다 */
async function withServer(t, run) {
  const app = express();
  app.use("/api/csp-report", cspReport);
  app.use(express.json());
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const warn = t.mock.method(console, "warn", () => {});
  const post = async (body, type, ip) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/csp-report`, {
      method: "POST",
      headers: { "Content-Type": type, "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, text: await res.text() };
  };
  try {
    await run(post, () => warn.mock.calls.map((call) => call.arguments.join(" ")));
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

const legacy = (blocked) => ({
  "csp-report": {
    "document-uri": `${SITE}/club?ticket=secret`,
    "effective-directive": "img-src",
    "blocked-uri": blocked,
  },
});

test("세 가지 형식을 모두 읽고 204, 위반마다 한 줄", async (t) => {
  await withServer(t, async (post, logged) => {
    const ip = "198.51.100.1";
    const reports = [
      { type: "csp-violation", url: `${SITE}/join`, body: { effectiveDirective: "font-src", blockedURL: "https://fonts.example.net/a.woff2" } },
      { type: "csp-violation", url: `${SITE}/join`, body: { effectiveDirective: "frame-src", blockedURL: "https://video.example.net/embed/1" } },
    ];
    assert.deepEqual(await post(legacy("https://a.example.net/x.png"), "application/csp-report", ip), { status: 204, text: "" });
    assert.deepEqual(await post(reports, "application/reports+json", ip), { status: 204, text: "" });
    assert.deepEqual(await post(legacy("https://b.example.net/x.png"), "application/json; charset=utf-8", ip), { status: 204, text: "" });
    assert.deepEqual(logged(), [
      "csp violation: img-src https://a.example.net · /club",
      "csp violation: font-src https://fonts.example.net · /join",
      "csp violation: frame-src https://video.example.net · /join",
      "csp violation: img-src https://b.example.net · /club",
    ]);
  });
});

test("같은 위반은 한 번만 남긴다", async (t) => {
  await withServer(t, async (post, logged) => {
    const ip = "198.51.100.2";
    for (let i = 0; i < 3; i += 1) {
      assert.equal((await post(legacy("https://same.example.net/x.png"), "application/csp-report", ip)).status, 204);
    }
    assert.equal(logged().length, 1);
  });
});

test("깨진 본문 · 너무 큰 본문 · 다른 형식도 204 이고 받은 것을 돌려보내지 않는다", async (t) => {
  await withServer(t, async (post, logged) => {
    const ip = "198.51.100.3";
    assert.deepEqual(await post("{", "application/csp-report", ip), { status: 204, text: "" });
    assert.deepEqual(await post("hello", "text/plain", ip), { status: 204, text: "" });
    const huge = legacy(`https://c.example.net/${"x".repeat(70 * 1024)}`);
    assert.deepEqual(await post(huge, "application/csp-report", ip), { status: 204, text: "" });
    assert.equal(logged().length, 1);
    assert.match(logged()[0], /너무 커서/);
  });
});

test("한 방문자가 1분에 30번을 넘기면 읽지 않고 204", async (t) => {
  await withServer(t, async (post, logged) => {
    const ip = "198.51.100.4";
    for (let i = 0; i < 32; i += 1) {
      assert.equal((await post(legacy(`https://n${i}.example.net/x.png`), "application/csp-report", ip)).status, 204);
    }
    assert.equal(logged().length, 30);
    // 다른 방문자는 따로 센다
    await post(legacy("https://other.example.net/x.png"), "application/csp-report", "198.51.100.5");
    assert.equal(logged().length, 31);
  });
});
