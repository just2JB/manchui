import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

/** 브라우저의 <audio> 처럼: 틀어 달라고 하면 바로 paused 가 풀리고, 소리가 나기 전에 멈추면 play() 가 실패한다 */
class FakeAudio {
  paused = true;
  ended = false;
  currentTime = 0;
  duration = 10;
  waiting = [];
  play() {
    this.paused = false;
    return new Promise((resolve, reject) => this.waiting.push({ resolve, reject }));
  }
  /** 소리가 나기 시작 */
  sound() {
    for (const { resolve } of this.waiting.splice(0)) resolve();
  }
  pause() {
    this.paused = true;
    for (const { reject } of this.waiting.splice(0)) reject(new Error("AbortError"));
  }
}

class FakeContext {
  state = "running";
  currentTime = 100;
  destination = {};
  sources = [];
  wake = null;
  createGain() {
    return { gain: { value: 1 }, connect() {}, disconnect() {} };
  }
  createBufferSource() {
    const source = { connect() {}, disconnect() {}, stop() {}, onended: null };
    source.start = (when, offset) => this.sources.push({ source, when, offset });
    return source;
  }
  resume() {
    return new Promise((resolve) => {
      this.wake = () => {
        this.state = "running";
        resolve();
      };
    });
  }
}

globalThis.Audio = FakeAudio;
globalThis.window = { AudioContext: FakeContext };
const { SyncPlayer, getAudioContext, outputLagMs } = await import("./syncPlayer.js");
const ctx = getAudioContext();
const BUFFER = { duration: 10 };

let player;
beforeEach(() => {
  ctx.state = "running";
  ctx.sources = [];
  ctx.wake = null;
  player = new SyncPlayer();
});

test("소리가 나기를 기다리는 사이 음원이 다 풀리면, 이어받은 쪽이 시작한 것으로 끝난다", async () => {
  player.currentTime = 3;
  const starting = player.play();
  player.setBuffer(BUFFER);
  await starting;
  assert.equal(player.usingBuffer, true);
  assert.equal(player.paused, false);
  assert.equal(player.element.paused, true);
  assert.deepEqual(ctx.sources.map((s) => s.offset), [3]);
});

test("소리가 나기를 기다리는 사이 배속을 바꿔도 이어서 기다린다", async () => {
  player.setBuffer(BUFFER);
  ctx.state = "suspended";
  const starting = player.play();
  player.playbackRate = 1.5;
  assert.equal(player.element.paused, false);
  ctx.wake();
  player.element.sound();
  await starting;
  assert.equal(ctx.sources.length, 0);
});

test("기다리는 사이 멈추면 실패로 끝나고 소리를 내지 않는다", async () => {
  const plain = player.play();
  player.pause();
  await assert.rejects(plain);

  player.setBuffer(BUFFER);
  ctx.state = "suspended";
  const starting = player.play();
  assert.equal(player.paused, false);
  player.pause();
  ctx.wake();
  await assert.rejects(starting);
  assert.equal(ctx.sources.length, 0);
  assert.equal(player.paused, true);
});

test("트는 중에 위치를 옮기면 그 자리부터 이어서 튼다", async () => {
  player.setBuffer(BUFFER);
  await player.play();
  player.currentTime = 4;
  assert.deepEqual(ctx.sources.map((s) => s.offset), [0, 4]);
  player.pause();
  player.currentTime = 6;
  assert.equal(ctx.sources.length, 2);
  assert.equal(player.currentTime, 6);
});

test("끝까지 틀면 끝난 것으로 보이고, 다시 틀면 처음부터 나온다", async () => {
  player.setBuffer(BUFFER);
  player.currentTime = 2;
  await player.play();
  ctx.sources[0].source.onended();
  assert.deepEqual([player.ended, player.paused, player.currentTime], [true, true, 10]);
  await player.play();
  assert.deepEqual([player.ended, player.paused, ctx.sources[1].offset], [false, false, 0]);
});

test("소리 장치의 지연: 모르면 0, 터무니없이 길면 한도까지만", () => {
  assert.equal(outputLagMs(), 0);
  Object.assign(ctx, { baseLatency: 0.01, outputLatency: 0 });
  assert.equal(outputLagMs(), 0);
  ctx.outputLatency = 0.19;
  assert.equal(outputLagMs(), 200);
  ctx.outputLatency = 3;
  assert.equal(outputLagMs(), 500);
});
