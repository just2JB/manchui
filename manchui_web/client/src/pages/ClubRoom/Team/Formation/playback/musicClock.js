/**
 * 재생 중 지금 곡 시각(ms)을 알려 주는 시계 둘. 쓰는 쪽(usePlayback)이 구분하지 않게 모양이 같다.
 * started: 시각이 실제로 흐르기 시작했는지 · reset: 위치를 옮긴 뒤 처음부터 다시 잰다
 *
 * @typedef {{ now: () => number, rate: () => number, started: () => boolean, reset: () => void }} MusicClock
 */

/** 음원 시각이 바뀌지 않는 동안 흐른 시간으로 메우는 한도 */
const FILL_MS = 250;

/**
 * 음원의 재생 위치.
 * 모바일은 currentTime 이 듬성듬성 바뀌어서, 바뀐 순간부터 흐른 시간으로 메운다.
 * 시작 직후에는 소리가 나기까지 잠깐 멈춰 있다. 그동안 앞으로 메우면 첫 박들이 일찍 울리므로, 실제로 움직인 뒤부터 메운다.
 * @returns {MusicClock}
 */
export function createAudioClock(audio) {
  let seen = null; // 마지막으로 바뀐 음원 시각과 그때
  let seenAt = 0;
  let first = null;
  let started = false;
  const rate = () => audio.playbackRate || 1;
  return {
    rate,
    started: () => started,
    reset() {
      seen = null;
      first = null;
      started = false;
    },
    now() {
      const now = performance.now();
      const at = audio.currentTime * 1000;
      if (first == null) first = at;
      if (!started && !audio.paused && at !== first) started = true;
      if (at !== seen || audio.paused || !started) {
        seen = at;
        seenAt = now;
        return at;
      }
      return at + Math.min(FILL_MS, (now - seenAt) * rate());
    },
  };
}

/** 음원이 없을 때 스스로 흐르는 시계 */
export function createFreeClock() {
  let base = 0;
  let at = 0;
  let speed = 1;
  const now = () => base + (performance.now() - at) * speed;
  return {
    now,
    rate: () => speed,
    started: () => true,
    reset() {},
    start(ms, rate = speed) {
      base = ms;
      at = performance.now();
      speed = rate;
    },
    /** 배속을 바꿔도 지금 위치에서 이어진다 */
    setRate(rate) {
      this.start(now(), rate);
    },
  };
}
