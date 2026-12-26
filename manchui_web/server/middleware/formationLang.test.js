const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const formationLang = require("./formationLang");
const lastError = require("./lastError");
const { handle, HttpError } = require("../utils/http");

async function ask(path, { lang, body = "{}" } = {}) {
  const app = express();
  app.use(formationLang);
  app.use(express.json());
  app.post("/done", (_req, res) => res.json({ message: "삭제했어요.", id: "x" }));
  app.post("/list", (_req, res) => res.json([{ message: "삭제했어요." }]));
  app.post("/none", (_req, res) => res.json(null));
  app.post("/missing", handle("삭제하지 못했어요.", async () => {
    throw new HttpError(404, "대형을 찾을 수 없어요.", { gone: true });
  }));
  app.use(lastError);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const headers = { "Content-Type": "application/json", ...(lang && { "X-Formation-Lang": lang }) };
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: "POST", headers, body });
    return { status: res.status, body: await res.json() };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("말을 알려 주지 않으면(동아리방) 한국어 그대로", async () => {
  assert.deepEqual((await ask("/done")).body, { message: "삭제했어요.", id: "x" });
  assert.equal((await ask("/missing")).body.message, "대형을 찾을 수 없어요.");
});

test("영어로 보는 사람에게는 안내문만 영어로", async () => {
  assert.deepEqual((await ask("/done", { lang: "en" })).body, { message: "Deleted.", id: "x" });
  assert.deepEqual(await ask("/missing", { lang: "en" }), { status: 404, body: { message: "Project not found.", gone: true } });
  // 라우트에 닿기 전에 막힌 요청
  assert.equal((await ask("/done", { lang: "en", body: "{" })).body.message, "Couldn't read the request.");
  // 안내문이 아닌 답은 건드리지 않는다
  assert.deepEqual((await ask("/list", { lang: "en" })).body, [{ message: "삭제했어요." }]);
  assert.equal((await ask("/none", { lang: "en" })).body, null);
});

test("모르는 말이면 한국어", async () => {
  assert.equal((await ask("/done", { lang: "xx" })).body.message, "삭제했어요.");
});
