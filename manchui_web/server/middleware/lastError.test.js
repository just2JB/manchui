const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const lastError = require("./lastError");

async function ask(path, options) {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  app.post("/ok", (_req, res) => res.json({ ok: true }));
  app.post("/boom", async () => {
    throw new Error("C:/secret/path");
  });
  app.use(lastError);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { error } = console;
  console.error = () => {};
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    return { status: res.status, body: await res.json() };
  } finally {
    console.error = error;
    server.closeAllConnections();
    server.close();
  }
}

test("깨진 본문 · 너무 큰 본문은 까닭을 알려 준다", async () => {
  assert.equal((await ask("/ok", { body: "{}" })).status, 200);
  assert.equal((await ask("/ok", { body: "{" })).status, 400);
  const big = await ask("/ok", { body: JSON.stringify({ a: "x".repeat(2000) }) });
  assert.equal(big.status, 413);
  assert.match(big.body.message, /너무 큽니다/);
});

test("라우트가 놓친 오류의 내용은 보내지 않는다", async () => {
  const res = await ask("/boom", { body: "{}" });
  assert.equal(res.status, 500);
  assert.doesNotMatch(JSON.stringify(res.body), /secret/);
});
