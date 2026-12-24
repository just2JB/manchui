const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { passwordChangeLimiter, roomFindLimiter, waitSeconds } = require("./rateLimits");

async function withServer(run) {
  const app = express();
  app.use((req, _res, next) => {
    req.userId = req.get("x-user");
    req.isExecutive = req.get("x-executive") === "1";
    next();
  });
  app.post("/find", roomFindLimiter, (req, res) => res.json({ waitSeconds: waitSeconds(req) }));
  app.post("/edit/:data", passwordChangeLimiter, (req, res) => res.status(req.get("x-wrong") ? 400 : 201).json({}));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const post = async (path, headers) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method: "POST", headers });
    return { status: res.status, body: await res.json() };
  };
  try {
    await run((headers) => post("/find", headers), post);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("빈 방 찾기: 부원은 10초에 한 번, 사람마다 따로 센다", async () => {
  await withServer(async (find) => {
    const first = await find({ "x-user": "member-a" });
    assert.equal(first.status, 200);
    assert.ok(first.body.waitSeconds >= 9 && first.body.waitSeconds <= 10);

    const again = await find({ "x-user": "member-a" });
    assert.equal(again.status, 429);
    assert.ok(again.body.waitSeconds >= 9 && again.body.waitSeconds <= 10);
    assert.match(again.body.message, /10초/);

    assert.equal((await find({ "x-user": "member-b" })).status, 200);
  });
});

test("빈 방 찾기: 임원진은 이어서 찾을 수 있다", async () => {
  await withServer(async (find) => {
    for (let i = 0; i < 3; i += 1) {
      const res = await find({ "x-user": "executive", "x-executive": "1" });
      assert.deepEqual(res, { status: 200, body: { waitSeconds: 0 } });
    }
  });
});

test("비밀번호 바꾸기: 틀린 것만 세고, 이름 바꾸기와 다른 사람은 막지 않는다", async () => {
  await withServer(async (_find, post) => {
    const wrong = { "x-user": "member-c", "x-wrong": "1" };
    assert.equal((await post("/edit/password", { "x-user": "member-c" })).status, 201);
    for (let i = 0; i < 10; i += 1) assert.equal((await post("/edit/password", wrong)).status, 400);
    assert.equal((await post("/edit/password", wrong)).status, 429);
    assert.equal((await post("/edit/username", { "x-user": "member-c" })).status, 201);
    assert.equal((await post("/edit/password", { "x-user": "member-d" })).status, 201);
  });
});
