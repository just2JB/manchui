import { test } from "node:test";
import assert from "node:assert/strict";
import { flushSaves, hasUnsaved } from "./saveFlow.js";

const saved = { title: "저장된 문서" };
const edited = { title: "고친 문서" };
const state = (over = {}) => ({
  doc: saved,
  savedDoc: saved,
  canEdit: true,
  saveState: "saved",
  saving: false,
  ...over,
});

test("떠날 때: 고친 것이 있으면 보내고, 없거나 보낼 수 없으면 안 보낸다", () => {
  assert.equal(hasUnsaved(state()), false);
  assert.equal(hasUnsaved(state({ doc: edited })), true);
  assert.equal(hasUnsaved(state({ doc: edited, saveState: "error" })), true);
  assert.equal(hasUnsaved(state({ doc: edited, saveState: "conflict" })), false);
  assert.equal(hasUnsaved(state({ doc: edited, canEdit: false })), false);
  assert.equal(hasUnsaved(state({ doc: null })), false);
});

test("떠날 때: 저장이 가는 중이면 되돌려서 같아 보여도 끝까지 본다", () => {
  assert.equal(hasUnsaved(state({ saving: true, saveState: "saving" })), true);
});

/** 편집기의 저장과 같은 방식: 한 번에 하나만 보내고, version 이 맞아야 받아 주는 서버 */
function fakeEditor() {
  const server = { doc: "v1", version: 1, requests: 0, waiting: [] };
  const local = { doc: "v1", saved: "v1", version: 1, running: null };
  const save = () => {
    if (local.running) return local.running;
    const target = local.doc;
    if (target === local.saved) return Promise.resolve(true);
    const base = local.version;
    server.requests += 1;
    local.running = new Promise((resolve) => server.waiting.push(resolve)).then((online) => {
      local.running = null;
      if (!online || base !== server.version) return false;
      server.doc = target;
      server.version += 1;
      local.version = server.version;
      local.saved = target;
      return true;
    });
    return local.running;
  };
  return { server, local, save, flush: () => flushSaves(() => local.running, save) };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("저장이 가는 중에 고치고 나가도 마지막 변경까지 저장된다", async () => {
  const { server, local, save, flush } = fakeEditor();
  local.doc = "v2";
  void save();
  local.doc = "v3";
  const left = flush();
  await settle();
  assert.equal(server.requests, 1); // 앞 저장을 기다린다
  server.waiting[0](true);
  await settle();
  server.waiting[1](true);
  assert.equal(await left, true);
  assert.equal(server.doc, "v3");
});

test("뒤로 가기와 화면 정리가 함께 불러도 같은 변경은 한 번만 보낸다", async () => {
  const { server, local, save, flush } = fakeEditor();
  local.doc = "v2";
  void save();
  local.doc = "v3";
  const both = Promise.all([flush(), flush()]);
  await settle();
  server.waiting[0](true);
  await settle();
  server.waiting[1](true);
  assert.deepEqual(await both, [true, true]);
  assert.equal(server.requests, 2);
  assert.equal(server.doc, "v3");
});

test("앞 저장이 실패하면 이어서 보내지 않고 실패로 알린다", async () => {
  const { server, local, save, flush } = fakeEditor();
  local.doc = "v2";
  void save();
  local.doc = "v3";
  const left = flush();
  server.version = 7; // 다른 사람이 먼저 저장
  server.waiting[0](true);
  assert.equal(await left, false);
  assert.equal(server.requests, 1);
});
