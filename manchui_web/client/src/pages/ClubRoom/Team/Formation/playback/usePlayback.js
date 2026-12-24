import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import { countInAt, countInDone, countInSeconds, planCountIn } from "../model/countIn";
import { countInLength, countInNumber } from "../model/formationModel";
import { NEAR_END_MS, NO_LOOP, activeLoop, loopStartPoint, withLoopOn, withLoopPoint } from "../model/loop";
import { createHeardLine } from "../model/soundSync";
import { capTicker, createTicker } from "../model/ticker";
import { createClicks } from "./clicks";
import { createAudioClock, createFreeClock, createOutputLag } from "./musicClock";
import { outputLagMs } from "./syncPlayer";

/** 끌어 옮기던 손이 이만큼 멈추면 다시 튼다 (ms) */
const SCRUB_RESUME_MS = 180;
/** 잠든 소리 장치가 깨어나기를 기다리는 한도 (ms) */
const WAKE_LIMIT_MS = 300;

/**
 * 재생. 음원이 있으면 음원 위치가, 없으면 스스로 흐르는 시계가 재생 위치다.
 * 배속(음높이 유지) · 구간 반복 · 시작 카운트(초 · 박자) · 메트로놈 · 소리 싱크를 맡는다.
 *
 * 소리와 화면을 나눠서 본다. 소리 쪽(advance)은 박을 예약하고 음원을 되돌리면서 위치를 line 에 적고,
 * 화면 쪽(draw)은 그 소리가 들리는 때에 맞춰 line 에서 꺼내 보인다 (model/soundSync.js).
 *
 * 재생 위치는 프레임마다 바뀌므로 상태로 두지 않고 time 으로 준다: 필요한 조각만 구독한다 (useTicker).
 *
 * audioInfo: useChoreoAudio 의 값 · formationsEnd: 마지막 대형이 끝나는 때 · grid: 박 계산표 (박자 카운트를 껐으면 null)
 * settings: 재생 설정 값 · onStart: 재생을 시작할 때 · onFail: 음원을 못 틀었을 때
 */
export function usePlayback({ audioInfo, assetId, formationsEnd, grid, settings, onStart, onFail }) {
  const { rate, volume, soundSync, countdownSec, countInBeats, metronome, clickVolume } = settings;
  const musicOff = Boolean(grid) && settings.musicOff;
  const { audio } = audioInfo;
  const audioReady = audioInfo.status === "ready";
  const endMs = Math.max(formationsEnd, audioReady ? audioInfo.durationMs : 0);
  /** 음원 끝 (음원이 없거나 길이를 모르면 Infinity) */
  const audioEnd = audioReady && audioInfo.durationMs > 0 ? audioInfo.durationMs : Infinity;

  const [position] = useState(() => createTicker(0));
  // 대형을 줄여 끝이 앞당겨지면 그 끝에 멈춰 보인다
  const time = useMemo(() => capTicker(position, endMs), [position, endMs]);
  /** 소리가 지난 자리들. 박자로 세는 시작 카운트(model/countIn.js)는 여기에 붙여 둔다 */
  const [line] = useState(createHeardLine);
  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState(null); // 남은 카운트, 안 세는 중이면 null
  const [loop, setLoop] = useState(NO_LOOP);
  const loopRef = useRef(loop);
  const syncRef = useRef(soundSync);
  useEffect(() => {
    loopRef.current = loop;
    syncRef.current = soundSync;
  }, [loop, soundSync]);

  // 재생 준비 중 (음원 불러오기 · 소리가 나기를 기다림)
  const [waiting, setWaitingState] = useState(false);
  const waitingRef = useRef(false);
  const setWaiting = useCallback((on) => {
    waitingRef.current = on;
    setWaitingState(on);
  }, []);
  /** 음원을 다 불러오면 바로 튼다 */
  const pendingPlayRef = useRef(false);
  /** 재생을 시작한 차례. 소리가 나기를 기다리는 사이 그만두거나 다시 시작하면, 앞 차례의 결과는 버린다 */
  const startTurnRef = useRef(0);
  const dropStart = useCallback(() => {
    startTurnRef.current += 1;
    setWaiting(false);
  }, [setWaiting]);

  const [clicks] = useState(createClicks);
  const [freeClock] = useState(createFreeClock);
  const [lag] = useState(() => createOutputLag(outputLagMs));
  /** 재생기가 소리를 넘긴 뒤 이만큼 있다가 들린다 (ms): 소리 장치의 지연 + 사용자가 맞춘 값 */
  const heardLate = useCallback(() => lag.get() + syncRef.current, [lag]);
  /** 초로 세는 동안 할 일들 (타이머). 안 세는 중이면 null */
  const secondsRef = useRef(null);
  /** 소리가 끝난 때. 화면은 마지막 소리가 들릴 때까지 더 간다 */
  const overRef = useRef(null);
  const scrubRef = useRef({ active: false, timer: null });
  /** 재생 루프가 읽는 박자 값. version 이 바뀌면 시계와 박 위치를 새로 잡는다 */
  const beatRef = useRef({ grid: null, on: false, musicOff: false, version: 0 });

  // 음원이 바뀌면 재생을 멈춘다
  const [playingAsset, setPlayingAsset] = useState(assetId);
  if (playingAsset !== assetId) {
    setPlayingAsset(assetId);
    setPlaying(false);
  }

  useEffect(() => clicks.setLevel(clickVolume), [clicks, clickVolume]);

  useEffect(() => {
    // 예약해 둔 박은 앞 빠르기로 잰 것이라 다시 잡는다
    beatRef.current.version += 1;
    if (audio) {
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      if ("preservesPitch" in audio) audio.preservesPitch = true;
    }
    freeClock.setRate(rate);
  }, [audio, audioReady, rate, freeClock]);

  useEffect(() => {
    // 재생 중에 템포 · 1박 · 구간을 고치면 예약해 둔 박을 버리고 새 표로 다시 잡는다
    const { grid: before, version } = beatRef.current;
    beatRef.current = { grid, on: metronome || musicOff, musicOff, version: grid === before ? version : version + 1 };
    if (audio) {
      audio.muted = musicOff;
      audio.volume = volume;
    }
  }, [volume, grid, metronome, musicOff, audio, audioReady]);

  /** 카운트 숫자. 프레임마다 불러도 바뀔 때만 다시 그린다 */
  const countRef = useRef(null);
  const showCount = useCallback((number) => {
    if (number === countRef.current) return;
    countRef.current = number;
    setCountdown(number);
  }, []);
  /** 세던 시작 카운트를 그만둔다 */
  const stopCount = useCallback(() => {
    for (const id of secondsRef.current ?? []) window.clearTimeout(id);
    secondsRef.current = null;
    showCount(null);
  }, [showCount]);
  /** 재생 위치를 옮긴 뒤 다시 틀려고 예약해 둔 것을 취소한다 */
  const cancelScrub = useCallback(() => {
    window.clearTimeout(scrubRef.current.timer);
    scrubRef.current.active = false;
  }, []);
  // 음원을 바꾸거나 화면을 떠나면 세던 카운트 · 다시 틀기 예약 · 기다리던 시작도 멈춘다 (불러오기를 기다리던 것은 새 음원을 이어서 기다린다)
  useEffect(
    () => () => {
      stopCount();
      cancelScrub();
      if (!pendingPlayRef.current) dropStart();
    },
    [assetId, stopCount, cancelScrub, dropStart],
  );
  // 재생이 멈추면 숫자도 지운다 (멈춘 채 초로 세는 중이면 둔다)
  useEffect(() => {
    if (!playing && !secondsRef.current) showCount(null);
  }, [playing, showCount]);

  /** start 부터 튼다. countIn: 박자로 셀 시작 카운트 */
  const startPlayback = useEvent(async (start, countIn = null) => {
    dropStart();
    cancelScrub();
    const turn = startTurnRef.current;
    overRef.current = null;
    lag.follow(Infinity);
    line.start(start, countIn);
    position.set(start);
    onStart();
    clicks.startAt(start, beatRef.current.grid);
    if (!audioReady) {
      freeClock.start(start, rate);
      setPlaying(true);
      return;
    }
    // 음원이 실제로 나오기 시작할 때까지 재생 버튼에 준비 중 표시
    setWaiting(true);
    audio.currentTime = start / 1000;
    audio.playbackRate = rate;
    const started = await audio.play().then(
      () => true,
      () => false,
    );
    if (turn !== startTurnRef.current) return;
    setWaiting(false);
    if (started) {
      setPlaying(true);
      return;
    }
    showCount(null);
    onFail();
  });

  /** start 에서 트는 방법: 틀 자리와 박자로 셀 카운트. 초로 세야 하면 null */
  const planAt = (start) =>
    countdownSec > 0
      ? planCountIn({ grid: countInBeats ? grid : null, startAt: start, endMs, option: countdownSec })
      : { from: start, countIn: null };

  /** 카운트 뒤의 play()는 터치 직후가 아니라 iOS가 막을 수 있어, 누른 지금 한 번 열어 둔다 */
  const openAudio = () => {
    const turn = startTurnRef.current;
    audio.muted = true;
    audio
      .play()
      .then(() => {
        // 느린 회선에서 카운트가 먼저 끝나 이미 재생을 시작했으면 멈추지 않는다
        if (turn === startTurnRef.current) audio.pause();
      })
      .catch(() => {})
      .finally(() => {
        audio.muted = beatRef.current.musicOff;
      });
  };

  /**
   * 초로 세는 시작 카운트: 멈춘 채 세고 끝나면 start 부터 재생.
   * again: 반복 구간 끝에서 되돌아 세는 것. 아직 들리지 않은 소리가 있으면 화면은 거기까지 보이고 멈춘다
   */
  const countBySeconds = (start, again = false) => {
    const option = countInSeconds(countdownSec);
    const total = countInLength(option);
    if (!again) lag.follow(Infinity);
    const late = heardLate();
    const timers = [];
    secondsRef.current = timers;
    const after = (ms, run) => timers.push(window.setTimeout(run, ms));
    const beep = (k) => clicks.beep(total - k === 1 ? "go" : "count");
    /** 화면을 시작 자리에 세우고 첫 숫자를 보인다 */
    const stand = () => {
      setPlaying(false);
      line.start(start);
      position.set(start);
      showCount(countInNumber(option, 0));
    };
    if (again && late > 0) {
      line.turn(start);
      after(late, stand);
    } else {
      stand();
    }
    if (again) audio?.pause();
    else if (audioReady) openAudio();
    beep(0);
    for (let k = 1; k < total; k += 1) {
      after(k * 1000, () => beep(k));
      after(k * 1000 + late, () => showCount(countInNumber(option, k)));
    }
    // 마지막 숫자는 음악이 들리기 시작할 때까지 둔다
    after(total * 1000, () => {
      secondsRef.current = null;
      void startPlayback(start);
    });
  };

  /** 반복 구간의 처음으로 되돌아 트는 방법 (planAt). 시작 카운트를 켜 뒀으면 되돌 때도 센다 (초로 세면 멈추고 null) */
  const wrapLoop = useEvent((start) => {
    const plan = planAt(start);
    if (!plan) countBySeconds(start, true);
    return plan;
  });

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    let { version } = beatRef.current;
    const music = audioReady ? createAudioClock(audio) : freeClock;
    /** 지금 무엇으로 트는지: 다 푼 음원(Web Audio)인가 */
    const onBuffer = () => audioReady && audio.usingBuffer;
    let buffered = onBuffer();
    const restart = () => {
      clicks.drop();
      music.reset();
    };
    /** 반복 구간의 처음부터 이어서 튼다 */
    const goBack = ({ from, countIn }) => {
      restart();
      clicks.startAt(from, beatRef.current.grid);
      line.turn(from, countIn);
      if (!audioReady) {
        freeClock.start(from);
        return;
      }
      audio.currentTime = from / 1000;
      if (audio.paused) audio.play().catch(() => setPlaying(false));
    };

    /** 소리 쪽: 박을 예약하고 지금 위치를 적는다. 반복 구간이나 곡의 끝에 닿았으면 되돌리거나 끝낸다 */
    const advance = () => {
      const beat = beatRef.current;
      if (version !== beat.version) {
        version = beat.version;
        restart();
      }
      if (buffered !== onBuffer()) {
        // 재생기가 바뀌었다 (배속 · 음원을 다 풀었을 때): 그 자리에서 다시 소리가 나기를 기다린다
        buffered = onBuffer();
        restart();
        line.turn(music.now(), line.tag());
      }
      const at = music.now();
      const ended = audioReady && audio.ended;
      // <audio> 는 지금 들리는 위치를 말한다: 소리 장치에는 그 지연만큼 뒤까지 이미 넘겼다. Web Audio 는 넘기는 위치를 말한다
      const ago = audioReady && !buffered ? lag.get() : 0;
      const t = ended ? at : at + ago * music.rate();
      const started = music.started();
      if (beat.on) clicks.wake();
      const range = activeLoop(loopRef.current, endMs);
      const last = range ? Math.min(range.end, endMs) : endMs;
      // 음원이 아직 소리 내기 전이면 박 예약을 미룬다 (움직이기 시작한 뒤 실제 시각으로)
      if (beat.grid && started) {
        clicks.schedule({ t, rate: music.rate(), grid: beat.grid, on: beat.on, countIn: line.tag(), until: range ? last : undefined });
      }

      if (!ended && t < last) {
        if (started) line.note(at, ago);
        return;
      }
      if (started) line.note(Math.min(t, last), ended ? ago : 0);
      if (range) {
        const plan = wrapLoop(range.start);
        if (plan) goBack(plan);
        return;
      }
      clicks.drop();
      overRef.current = performance.now() - (ended ? ago : 0);
    };

    /** 화면 쪽: 지금 들리는 소리의 위치와 카운트 숫자 */
    const draw = () => {
      const late = heardLate();
      if (overRef.current != null && performance.now() - overRef.current >= late) {
        if (audioReady && !audio.paused) audio.pause();
        position.set(line.last());
        setPlaying(false);
        return;
      }
      const { at, on, tag } = line.look(late, music.rate());
      position.set(at);
      // 소리가 나기를 기다리는 동안은 보이던 숫자를 그대로 둔다
      if (!on) return;
      const now = beatRef.current.grid;
      showCount(tag && now && !countInDone(tag, at) ? countInAt(tag, at, now) : null);
    };

    const tick = () => {
      raf = window.requestAnimationFrame(tick);
      // 끌어 옮기는 동안은 놓을 자리를 그대로 보인다
      if (scrubRef.current.active) return;
      lag.follow();
      // 초로 세는 중(반복)이거나 곡이 끝났으면 남은 소리를 화면에 마저 보이기만 한다
      if (!secondsRef.current && overRef.current == null) advance();
      draw();
    };
    // 백그라운드에서 돌아오면: 잠든 소리 장치를 깨우고, 밀린 박을 몰아서 치지 않게 박 위치를 다시 잡는다
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      clicks.resume();
      restart();
      line.start(music.now(), line.tag());
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      clicks.drop();
    };
  }, [playing, audioReady, audio, endMs, position, line, lag, heardLate, clicks, freeClock, wrapLoop, showCount]);

  const stop = useEvent(() => {
    if (!playing) return;
    cancelScrub();
    stopCount();
    audio?.pause();
    setPlaying(false);
  });

  /** 재생을 눌렀을 때 시작할 자리: 끝이면 처음, 반복 구간 밖이면 반복 시작 */
  const startPoint = (range) => {
    const at = time.get();
    return loopStartPoint(at >= audioEnd - NEAR_END_MS ? 0 : at, range, endMs);
  };

  const toggle = useEvent(async () => {
    // 준비 중에 다시 누르면 취소
    if (waitingRef.current) {
      pendingPlayRef.current = false;
      dropStart();
      stopCount();
      audio?.pause();
      return;
    }
    if (playing) {
      stop();
      return;
    }
    // 음원을 아직 불러오는 중이면 기다렸다가 준비되면 바로 재생 (음원 없이 먼저 달리다 끊기지 않게)
    if (audioInfo.status === "loading") {
      pendingPlayRef.current = true;
      setWaiting(true);
      return;
    }
    if (secondsRef.current) {
      stopCount();
      return;
    }
    const start = startPoint(loop);
    // 박 소리는 재생 중(터치 밖)에 나므로, 누른 지금 소리 장치를 깨워 둔다 (iOS)
    await clicks.ready(WAKE_LIMIT_MS);
    const plan = planAt(start);
    if (plan) await startPlayback(plan.from, plan.countIn);
    else countBySeconds(start);
  });
  // 기다리던 음원이 준비되면(또는 못 불러오면) 그때 재생
  useEffect(() => {
    if (!pendingPlayRef.current || audioInfo.status === "loading") return;
    pendingPlayRef.current = false;
    setWaiting(false);
    void toggle();
  }, [audioInfo.status, setWaiting, toggle]);

  /** 카운트 없이 지금 위치부터 튼다 */
  const playHere = useEvent(() => {
    if (playing) return;
    stopCount();
    void startPlayback(startPoint(NO_LOOP));
  });

  /** 재생 위치를 t 로 옮긴다. last: 갈 수 있는 끝 (방금 늘어난 대형은 지금 끝보다 뒤일 수 있다) */
  const seek = useEvent((t, last = endMs) => {
    // 카운트 중에 위치를 바꾸면 카운트는 취소한다
    stopCount();
    const next = Math.min(Math.max(0, t), last);
    if (playing) {
      const scrub = scrubRef.current;
      scrub.active = true;
      // 옮기는 동안은 음원을 멈춰 둔다 (소리도 안 나고, 시계도 새 위치에서 다시 잡는다)
      if (audioReady) audio.pause();
      clicks.drop();
      window.clearTimeout(scrub.timer);
      scrub.timer = window.setTimeout(() => {
        setPlaying(false);
        // 손을 멈추면: 멈춤 → 재생과 똑같이 새 위치의 구간 템포 · 박을 찾아 메트로놈과 같이 다시 튼다. 끝으로 옮겼으면 멈춘다
        if (next < Math.min(last, audioEnd)) void startPlayback(next);
      }, SCRUB_RESUME_MS);
    }
    position.set(next);
    if (audioReady) audio.currentTime = next / 1000;
    else if (playing) freeClock.start(next);
  });
  const rewind = useCallback(() => seek(0), [seek]);

  /** 지금 위치를 반복 구간의 시작("start") · 끝("end")으로 */
  const setLoopPoint = useEvent((which) => {
    const at = time.get();
    setLoop((prev) => withLoopPoint(prev, which, at));
  });
  const setLoopOn = useCallback((on) => setLoop((prev) => withLoopOn(prev, on)), []);
  const clearLoop = useCallback(() => setLoop(NO_LOOP), []);

  return {
    /** 재생 위치 시계 (endMs 를 넘지 않게 읽는다) · 위치를 바로 정하기 */
    time,
    setTime: position.set,
    endMs,
    playing,
    waiting,
    countdown,
    counting: countdown != null,
    toggle,
    stop,
    playHere,
    seek,
    rewind,
    wakeSound: clicks.wake,
    loop,
    setLoopPoint,
    setLoopOn,
    clearLoop,
  };
}
