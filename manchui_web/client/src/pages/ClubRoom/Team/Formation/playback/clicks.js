import { gridCount, gridIndexAt, gridTime } from "../model/formationModel.js";
import { getAudioContext } from "./syncPlayer.js";

/** 박 소리를 이만큼 앞까지 미리 예약한다 (ms). 화면이 잠깐 멈칫해도(무대 · 파형 그리기) 박을 놓치지 않게 넉넉히 */
const LOOKAHEAD_MS = 250;
/** 이보다 늦게 알아챈 박은 건너뛴다 (어긋난 소리보다 한 박 쉬는 게 낫다) */
const LATE_MS = 30;

/** count 카운트 · go 마지막 카운트 · tick 박 · accent 8카운트의 1박 */
const SOUNDS = {
  count: { wave: "sine", hz: 880, sec: 0.16, peak: 0.45 },
  go: { wave: "sine", hz: 1320, sec: 0.16, peak: 0.45 },
  tick: { wave: "triangle", hz: 1000, sec: 0.06, peak: 0.32 },
  accent: { wave: "triangle", hz: 1700, sec: 0.06, peak: 0.45 },
};
const ATTACK_SEC = 0.005;
const FLOOR = 0.0001;

/**
 * 메트로놈 · 시작 카운트 소리.
 * 곧 올 박을 소리 장치의 시계에 미리 예약해서, 화면 갱신 간격과 상관없이 박에 딱 맞게 낸다.
 */
export function createClicks() {
  let ctx = null;
  let level = 1;
  /** 예약해 둔 소리 (멈추거나 위치를 옮기면 끊는다) */
  const pending = [];
  /** 마지막으로 예약한 박 번호 */
  let last = null;
  /** 소리를 예약해 둔 시작 카운트 */
  let counted = null;

  const resume = () => {
    if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
  };
  /** 소리 장치를 열고 깨운다. 누르는 순간에 부르면 iOS 에서도 열린다. 못 열면 null */
  const wake = () => {
    try {
      ctx ??= getAudioContext();
      resume();
      return ctx;
    } catch {
      return null;
    }
  };

  /** 소리 한 번. at: 소리 장치 시각(초)에 맞춰 예약 (없으면 지금) */
  const beep = (kind, at = null) => {
    if (level <= 0) return;
    const sound = wake();
    // 잠들었던 장치는 깨우기만 하고 이번 소리는 건너뛴다 (늦게 몰아서 나지 않게)
    if (sound?.state !== "running") return;
    try {
      const { wave, hz, sec, peak } = SOUNDS[kind];
      const osc = sound.createOscillator();
      const gain = sound.createGain();
      const from = Math.max(sound.currentTime, at ?? 0);
      osc.type = wave;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(FLOOR, from);
      gain.gain.exponentialRampToValueAtTime(Math.max(FLOOR * 2, peak * level), from + ATTACK_SEC);
      gain.gain.exponentialRampToValueAtTime(FLOOR, from + sec);
      osc.connect(gain).connect(sound.destination);
      osc.start(from);
      osc.stop(from + sec + 0.02);
      if (at == null) return;
      pending.push(osc);
      osc.onended = () => {
        const i = pending.indexOf(osc);
        if (i >= 0) pending.splice(i, 1);
      };
    } catch {
      // 소리를 못 내도 숫자는 보인다
    }
  };

  return {
    wake,
    /** 열려 있던 장치만 깨운다 (백그라운드에서 돌아왔을 때) */
    resume,
    beep,
    setLevel(next) {
      level = next;
    },

    /** 장치가 깨어난 다음 시작해야 첫 박부터 맞는다. 오래 걸리면 기다리지 않는다 */
    async ready(limitMs) {
      const sound = wake();
      if (!sound || sound.state === "running") return;
      try {
        await Promise.race([sound.resume(), new Promise((resolve) => window.setTimeout(resolve, limitMs))]);
      } catch {
        // 소리 없이도 재생은 된다
      }
    },

    /** 예약해 둔 소리를 끊고 박 위치를 다시 잡는다 (위치 이동 · 반복 · 멈춤 · 템포를 고쳤을 때) */
    drop() {
      for (const osc of pending.splice(0)) {
        try {
          osc.stop();
        } catch {
          // 이미 끝남
        }
      }
      last = null;
      counted = null;
    },

    /** ms 에서 재생을 시작한다: 그 자리의 박부터 친다 */
    startAt(ms, grid) {
      last = grid ? gridIndexAt(ms - 1, grid) : null;
    },

    /**
     * 재생 중 매 프레임: 곧 올 박을 예약한다.
     * t: 지금 소리 장치에 넘기는 곡 시각 · on: 메트로놈 · countIn: 이번에 세는 시작 카운트
     * until: 여기서 되돌아간다 (반복 구간의 끝). 거기 걸린 박은 되돌아간 자리의 첫 박이 대신한다
     */
    schedule({ t, rate, grid, on, countIn, until = Infinity }) {
      const now = gridIndexAt(t, grid);
      // 앞뒤로 1박 넘게 건너뛰었으면 소리 없이 따라간다
      if (last == null || now > last + 1 || now < last - 1) last = now;
      /** 박 k 를 그 박 시각에. 곡 앞이거나 이미 늦은 박은 건너뛴다 */
      const beepAt = (kind, k) => {
        const at = gridTime(k, grid);
        const waitMs = (at - t) / rate;
        if (at >= 0 && waitMs >= -LATE_MS) beep(kind, ctx.currentTime + Math.max(0, waitMs / 1000));
      };
      // 카운트 소리는 음원이 움직이기 시작하면 한꺼번에 예약한다 (화면이 잠깐 멈춰도 빠지지 않게)
      if (countIn && counted !== countIn && wake()?.state === "running") {
        counted = countIn;
        for (let k = countIn.first; k <= countIn.go; k += 1) beepAt(k >= countIn.go ? "go" : "count", k);
      }
      // 구간 끝은 1ms 단위로 반올림돼 있어서 그만큼 앞까지만 친다
      const ahead = Math.min(t + LOOKAHEAD_MS * rate, until - 1);
      while (gridTime(last + 1, grid) <= ahead) {
        last += 1;
        // 카운트 박과 그 앞은 건너뛰고, 진짜 시작 쪽 박부터 메트로놈
        const inCount = countIn && last <= countIn.go;
        if (on && !inCount && ctx?.state === "running") {
          beepAt(gridCount(last, grid).beat === 1 ? "accent" : "tick", last);
        }
      }
    },
  };
}
