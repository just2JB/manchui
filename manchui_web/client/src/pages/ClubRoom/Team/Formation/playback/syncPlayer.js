/**
 * 음원과 메트로놈을 같은 시계로 맞추는 재생기.
 *
 * <audio> 와 Web Audio(메트로놈)는 시계가 달라서, <audio> 위치를 읽어 박을 맞추면 가끔 어긋난다.
 * 그래서 음원을 통째로 풀어(AudioBuffer) 메트로놈과 같은 AudioContext 로 튼다 → 같은 시계라 박이 딱 맞는다.
 *
 * 배속(1배가 아닐 때)은 음높이를 지키려고 지금처럼 <audio> 로 튼다. 풀기 전·실패해도 <audio>.
 * 편집기는 <audio> 와 같은 모양(currentTime · play · pause · paused · ended …)으로 쓴다.
 */

let sharedCtx = null;
/** 음원 시작을 이만큼 뒤로 예약 (초) */
const START_LEAD_SEC = 0.04;
/** 잠든 소리 장치가 깨어나기를 기다리는 한도 (ms) */
const WAKE_LIMIT_MS = 1500;
/** 소리 장치가 알려 오는 지연을 믿는 한도 (ms) */
const MAX_LAG_MS = 500;

/** 음원·메트로놈이 함께 쓰는 소리 장치 (하나만) */
export function getAudioContext() {
  if (sharedCtx) return sharedCtx;
  const Ctx = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
  if (!Ctx) return null;
  sharedCtx = new Ctx();
  return sharedCtx;
}

/**
 * 소리 장치에 넘긴 소리가 들리기까지 걸리는 시간 (ms). 블루투스 이어폰이면 길다.
 * 알려 주지 않는 브라우저이거나 장치를 막 열어 아직 모르면 0
 */
export function outputLagMs() {
  const { baseLatency = 0, outputLatency = 0 } = sharedCtx ?? {};
  return outputLatency > 0 ? Math.min(MAX_LAG_MS, (baseLatency + outputLatency) * 1000) : 0;
}

/** AudioBuffer 를 AudioContext 로 트는 부분. paused · ended · play 는 <audio> 와 뜻이 같다 */
class BufferEngine {
  constructor(ctx, buffer, output) {
    this.ctx = ctx;
    this.buffer = buffer;
    this.output = output;
    /** 틀어 달라고 하면 바로 false (소리 장치가 깨어나기를 기다리는 동안에도) */
    this.paused = true;
    this.ended = false;
    /** 소리를 내고 있을 때만 있다 */
    this.source = null;
    this.startCtx = 0;
    this.offset = 0;
  }

  get duration() {
    return this.buffer.duration;
  }

  get currentTime() {
    if (!this.source) return this.offset;
    // 시작 예약 시각 전에는 시작 위치에 머문다
    return Math.min(this.duration, this.offset + Math.max(0, this.ctx.currentTime - this.startCtx));
  }

  set currentTime(sec) {
    const running = Boolean(this.source);
    this.stopSource();
    this.offset = Math.min(Math.max(0, Number(sec) || 0), this.duration);
    this.ended = false;
    if (running) this.startSource();
  }

  startSource() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.connect(this.output);
    src.onended = () => {
      // 끝까지 재생해서 멈춘 경우만 (멈춤·이동으로 끊은 건 stopSource 가 먼저 떼어 낸다)
      if (this.source !== src) return;
      this.source = null;
      this.offset = this.duration;
      this.paused = true;
      this.ended = true;
    };
    // "지금"으로 예약하면 처리될 땐 이미 지나 있어 조금 늦게 시작한다 → 살짝 뒤로 예약하고 그 시각을 기준으로
    this.startCtx = this.ctx.currentTime + START_LEAD_SEC;
    src.start(this.startCtx, this.offset);
    this.source = src;
  }

  stopSource() {
    const src = this.source;
    this.source = null;
    if (!src) return;
    src.onended = null;
    try {
      src.stop();
    } catch {
      // 이미 멈춤
    }
    src.disconnect();
  }

  async play() {
    this.paused = false;
    if (this.ctx.state !== "running") {
      // 소리 장치가 안 깨어나면(누르지 않고 시작 등) 오래 기다리지 않고 실패로 알린다
      await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, WAKE_LIMIT_MS))]);
      if (this.paused) throw new Error("paused before start");
      if (this.ctx.state !== "running") {
        this.paused = true;
        throw new Error("audio context suspended");
      }
    }
    if (this.source) return;
    if (this.offset >= this.duration - 0.01) this.offset = 0;
    this.ended = false;
    this.startSource();
  }

  pause() {
    this.offset = this.currentTime;
    this.paused = true;
    this.stopSource();
  }
}

/**
 * <audio> 모양의 재생기. element 는 늘 불러 두고(길이·배속·대체용),
 * 음원을 다 풀면(setBuffer) 1배속에서는 Web Audio 로 튼다.
 */
export class SyncPlayer {
  constructor() {
    this.element = typeof Audio !== "undefined" ? new Audio() : null;
    if (this.element) this.element.preload = "auto";
    this.engine = null;
    this.gain = null;
    /** 마지막으로 튼 결과 (Promise) */
    this.starting = null;
    this.rate = 1;
    this.vol = 1;
    this.mute = false;
    this.pitch = true;
  }

  /** 지금 Web Audio 로 트는 중인가 */
  get usingBuffer() {
    return Boolean(this.engine) && this.rate === 1;
  }

  get active() {
    return this.usingBuffer ? this.engine : this.element;
  }

  /** 음원을 다 풀었으면 넘긴다 (null 이면 <audio> 로만) */
  setBuffer(buffer) {
    const wasPlaying = !this.paused;
    const at = this.currentTime;
    this.pause();
    this.engine = null;
    if (buffer) {
      const ctx = getAudioContext();
      if (ctx) {
        if (!this.gain) {
          this.gain = ctx.createGain();
          this.gain.connect(ctx.destination);
        }
        this.applyVolume();
        this.engine = new BufferEngine(ctx, buffer, this.gain);
      }
    }
    this.currentTime = at;
    if (wasPlaying) void this.play().catch(() => {});
  }

  /** 엔진을 바꿔 탈 때(배속 바뀜): 위치·재생 상태를 그대로 옮긴다 */
  switchTo(update) {
    const before = this.active;
    const playingNow = !this.paused;
    const at = this.currentTime;
    update();
    const after = this.active;
    if (after === before) return;
    before?.pause();
    if (after) after.currentTime = at;
    if (playingNow) this.play().catch(() => {});
  }

  applyVolume() {
    if (this.gain) this.gain.gain.value = this.mute ? 0 : this.vol;
    if (this.element) {
      this.element.volume = this.vol;
      this.element.muted = this.mute;
    }
  }

  get currentTime() {
    return this.active?.currentTime ?? 0;
  }

  set currentTime(sec) {
    if (this.active) this.active.currentTime = sec;
  }

  get paused() {
    return this.active?.paused ?? true;
  }

  get ended() {
    return this.active?.ended ?? false;
  }

  get seeking() {
    return this.usingBuffer ? false : Boolean(this.element?.seeking);
  }

  get readyState() {
    return this.usingBuffer ? 4 : (this.element?.readyState ?? 0);
  }

  get duration() {
    return this.engine ? this.engine.duration : (this.element?.duration ?? NaN);
  }

  get playbackRate() {
    return this.rate;
  }

  set playbackRate(value) {
    const next = Number(value) || 1;
    if (next === this.rate) return;
    this.switchTo(() => {
      this.rate = next;
      if (this.element) this.element.playbackRate = next;
    });
  }

  get defaultPlaybackRate() {
    return this.element?.defaultPlaybackRate ?? 1;
  }

  set defaultPlaybackRate(value) {
    if (this.element) this.element.defaultPlaybackRate = value;
  }

  get preservesPitch() {
    return this.pitch;
  }

  set preservesPitch(value) {
    this.pitch = value;
    if (this.element && "preservesPitch" in this.element) this.element.preservesPitch = value;
  }

  get volume() {
    return this.vol;
  }

  set volume(value) {
    this.vol = value;
    this.applyVolume();
  }

  get muted() {
    return this.mute;
  }

  set muted(value) {
    this.mute = Boolean(value);
    this.applyVolume();
  }

  /**
   * 소리가 나기 시작하면 끝나는 Promise. 기다리는 사이 재생기가 바뀌면(다 풀림 · 배속 바뀜)
   * 앞의 것은 멈추면서 실패하므로, 넘겨받은 쪽이 시작하기를 이어서 기다린다.
   */
  play() {
    if (!this.active) return Promise.reject(new Error("no audio"));
    const starting = Promise.resolve(this.active.play()).catch((error) => {
      if (this.starting === starting) throw error;
      return this.starting;
    });
    this.starting = starting;
    return starting;
  }

  pause() {
    this.engine?.pause();
    this.element?.pause();
  }

  /** 화면을 떠날 때: 음원을 놓고 소리 장치를 재운다 (다시 틀 때 play 가 깨운다) */
  dispose() {
    this.pause();
    this.setBuffer(null);
    // 끊은 gain 이 남아 있으면 다음 setBuffer 가 새로 잇지 않아 소리가 안 난다
    this.gain?.disconnect();
    this.gain = null;
    this.element?.removeAttribute("src");
    this.element?.load();
    if (sharedCtx?.state === "running") void sharedCtx.suspend().catch(() => {});
  }
}
