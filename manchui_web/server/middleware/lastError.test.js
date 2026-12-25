const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const mongoose = require("mongoose");
const lastError = require("./lastError");
const { HttpError } = require("../utils/http");

const Note = mongoose.model("LastErrorTestNote", new mongoose.Schema({ title: { type: String, required: true } }));

async function ask(path, options) {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  app.post("/ok", (_req, res) => res.json({ ok: true }));
  app.post("/boom", async () => {
    throw new Error("C:/secret/path");
  });
  // try/catch 없이 던지는 라우트: express 5 가 lastError 로 넘긴다
  app.post("/invalid", async () => {
    await new Note({}).validate();
  });
  app.post("/conflict", async () => {
    throw new mongoose.Error.VersionError(new Note({ title: "a" }), 1, ["title"]);
  });
  app.post("/gone", async () => {
    throw new HttpError(404, "대형을 찾을 수 없어요.", { id: "x" });
  });
  app.use(lastError);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { error, warn } = console;
  console.error = () => {};
  console.warn = () => {};
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    return { status: res.status, body: await res.json() };
  } finally {
    console.error = error;
    console.warn = warn;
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

test("라우트가 놓친 검증 오류 · 충돌 · HttpError 도 라우트에서 잡은 것과 같게 답한다", async () => {
  assert.deepEqual(await ask("/invalid", { body: "{}" }), {
    status: 400,
    body: { message: "입력한 값을 확인해 주세요." },
  });
  const conflict = await ask("/conflict", { body: "{}" });
  assert.equal(conflict.status, 409);
  assert.match(conflict.body.message, /먼저 바뀌었어요/);
  assert.deepEqual(await ask("/gone", { body: "{}" }), {
    status: 404,
    body: { message: "대형을 찾을 수 없어요.", id: "x" },
  });
});
