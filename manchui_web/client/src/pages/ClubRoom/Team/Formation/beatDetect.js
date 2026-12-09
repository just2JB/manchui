/**
 * 음원에서 BPM 과 첫 박 위치를 어림한다 (브라우저 안에서만, 서버 없이).
 *
 * 1. 음원을 받아 풀고, 앞쪽 최대 MAX_SEC 초만 모노 22050Hz 로 다시 뽑는다.
 * 2. 짧은 창마다 소리 세기(로그)를 재고, 세기가 커지는 정도 = '소리가 치는' 곡선을 만든다.
 * 3. 그 곡선이 몇 칸마다 되풀이되는지(자기상관)로 대략의 템포를 잡는다. 120 근처를 조금 더 믿는다.
 * 4. 그 근처 템포를 촘촘히 바꿔 가며, 박 자리에 치는 소리가 가장 많이 겹치는 템포·위치를 고른다.
 * 5. 첫 박은 음악이 실제로 시작되는 곳 이후의 첫 박 자리.
 *
 * 템포가 바뀌는 곡은 맞지 않을 수 있고, 2배·절반으로 잡힐 수 있다 (화면에서 ×2 · ÷2 로 고친다).
 */

const SR = 22050;
const HOP = 256;
const WIN = 1024;
const MAX_SEC = 150;
const BPM_LOW = 60;
const BPM_HIGH = 200;

async function decode(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  const data = await res.arrayBuffer();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error("no audio context");
  const ctx = new Ctx();
  try {
    return await new Promise((resolve, reject) => {
      // 오래된 Safari 는 콜백 방식만 된다
      const p = ctx.decodeAudioData(data, resolve, reject);
      if (p && typeof p.then === "function") p.then(resolve, reject);
    });
  } finally {
    ctx.close?.().catch?.(() => {});
  }
}

async function toMono(buffer) {
  const seconds = Math.min(buffer.duration, MAX_SEC);
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const off = new Offline(1, Math.max(1, Math.ceil(seconds * SR)), SR);
  const src = off.createBufferSource();
  src.buffer = buffer;
  src.connect(off.destination);
  src.start(0);
  const rendered = await off.startRendering();
  return rendered.getChannelData(0);
}

/** 창마다 로그 세기 → 커지는 만큼(onset), 주변 평균을 빼서 꾸준한 소리는 지운다 */
function onsetCurve(x) {
  const n = Math.floor((x.length - WIN) / HOP);
  if (n < 50) return null;
  const env = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    let s = 0;
    const base = i * HOP;
    for (let j = 0; j < WIN; j += 1) {
      const v = x[base + j];
      s += v * v;
    }
    env[i] = Math.log1p((1000 * s) / WIN);
  }
  const raw = new Float32Array(n);
  for (let i = 1; i < n; i += 1) raw[i] = Math.max(0, env[i] - env[i - 1]);
  const half = 8;
  const onset = new Float32Array(n);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < Math.min(n, half); i += 1) {
    sum += raw[i];
    count += 1;
  }
  for (let i = 0; i < n; i += 1) {
    const add = i + half;
    if (add < n) {
      sum += raw[add];
      count += 1;
    }
    const drop = i - half - 1;
    if (drop >= 0) {
      sum -= raw[drop];
      count -= 1;
    }
    onset[i] = Math.max(0, raw[i] - sum / count);
  }
  return onset;
}

function sampleAt(onset, pos) {
  const i = Math.round(pos);
  return i >= 0 && i < onset.length ? onset[i] : 0;
}

/** 템포 bpm 으로 박을 놓았을 때 가장 잘 맞는 위치(칸)와 점수 */
function bestPhase(onset, fps, bpm) {
  const period = (60 * fps) / bpm;
  let best = { phase: 0, score: -1 };
  for (let phase = 0; phase < period; phase += 1) {
    let score = 0;
    for (let pos = phase; pos < onset.length; pos += period) score += sampleAt(onset, pos);
    if (score > best.score) best = { phase, score };
  }
  return best;
}

export function analyzeOnsets(onset, fps) {
  const n = onset.length;
  // 3. 자기상관 + 120 근처 가중
  let coarse = null;
  const minLag = Math.floor((60 * fps) / BPM_HIGH);
  const maxLag = Math.ceil((60 * fps) / BPM_LOW);
  for (let lag = minLag; lag <= maxLag && lag < n; lag += 1) {
    let r = 0;
    for (let i = 0; i + lag < n; i += 1) r += onset[i] * onset[i + lag];
    r /= n - lag;
    const bpm = (60 * fps) / lag;
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2);
    const score = r * prior;
    if (!coarse || score > coarse.score) coarse = { bpm, score };
  }
  if (!coarse) return null;

  // 4. 근처 템포를 촘촘히
  let best = null;
  for (let bpm = coarse.bpm * 0.96; bpm <= coarse.bpm * 1.04; bpm += 0.05) {
    const { phase, score } = bestPhase(onset, fps, bpm);
    if (!best || score > best.score) best = { bpm, phase, score };
  }
  let bpm = Math.round(best.bpm * 10) / 10;
  if (Math.abs(bpm - Math.round(bpm)) <= 0.15) bpm = Math.round(bpm);

  // 프레임 i 의 세기 증가는 창 끝 무렵에 들어온 소리 → 그 시각으로
  const frameMs = (i) => ((i * HOP + WIN - HOP / 2) / SR) * 1000;
  const beatMs = 60000 / bpm;
  const phaseMs = frameMs(best.phase);

  // 5. 음악이 시작되는 곳: 치는 소리가 처음으로 꽤 커지는 칸
  let peak = 0;
  for (let i = 0; i < n; i += 1) peak = Math.max(peak, onset[i]);
  let startFrame = 0;
  for (let i = 0; i < n; i += 1) {
    if (onset[i] >= peak * 0.25) {
      startFrame = i;
      break;
    }
  }
  const startMs = frameMs(startFrame);
  const k = Math.ceil((startMs - beatMs * 0.3 - phaseMs) / beatMs);
  let offsetMs = phaseMs + k * beatMs;
  while (offsetMs < 0) offsetMs += beatMs;
  return { bpm, offsetMs: Math.round(offsetMs) };
}

/** @returns {Promise<{ bpm: number, offsetMs: number } | null>} */
export async function detectBeat(url) {
  const buffer = await decode(url);
  const mono = await toMono(buffer);
  const onset = onsetCurve(mono);
  if (!onset) return null;
  return analyzeOnsets(onset, SR / HOP);
}
