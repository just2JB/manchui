import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import { countInAt, countInDone, countInSeconds, planCountIn } from "../model/countIn";
import { countInLength, countInNumber } from "../model/formationModel";
import { NO_LOOP, activeLoop, loopStartPoint, withLoopOn, withLoopPoint } from "../model/loop";
import { capTicker, createTicker } from "../model/ticker";
import { createClicks } from "./clicks";
import { createAudioClock, createFreeClock } from "./musicClock";

/** 끌어 옮기던 손이 이만큼 멈추면 다시 튼다 (ms) */
const SCRUB_RESUME_MS = 180;
/** 잠든 소리 장치가 깨어나기를 기다리는 한도 (ms) */
const WAKE_LIMIT_MS = 300;

/**
 * 재생. 음원이 있으면 음원 위치가, 없으면 스스로 흐르는 시계가 재생 위치다.
 * 배속(음높이 유지) · 구간 반복 · 시작 카운트(초 · 박자) · 메트로놈을 맡는다.
 *
 * 재생 위치는 프레임마다 바뀌므로 상태로 두지 않고 time 으로 준다: 필요한 조각만 구독한다 (useTicker).
 *
 * audioInfo: useChoreoAudio 의 값 · formationsEnd: 마지막 대형이 끝나는 때 · grid: 박 계산표 (박자 카운트를 껐으면 null)
 * settings: 재생 설정 값 · onStart: 재생을 시작할 때 · onFail: 음원을 못 틀었을 때
 */
export function usePlayback({ audioInfo, assetId, formationsEnd, grid, settings, onStart, onFail }) {
  const { rate, volume, countdownSec, countInBeats, metronome, clickVolume } = settings;
  const musicOff = Boolean(grid) && settings.musicOff;
  const { audio } = audioInfo;
  const audioReady = audioInfo.status === "ready";
  const endMs = Math.max(formationsEnd, audioReady ? audioInfo.durationMs : 0);

  const [position] = useState(() => createTicker(0));
  // 대형을 줄여 끝이 앞당겨지면 그 끝에 멈춰 보인다
  const time = useMemo(() => capTicker(position, endMs), [position, endMs]);
  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState(null); // 남은 카운트, 안 세는 중이면 null
  const [loop, setLoop] = useState(NO_LOOP);
  const loopRef = useRef(loop);
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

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
  const secondsTimerRef = useRef(null); // 초로 세는 카운트
  const countInRef = useRef(null); // 박자로 세는 카운트 (model/countIn.js)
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

  const stopSeconds = useCallback(() => {
    window.clearInterval(secondsTimerRef.current);
    secondsTimerRef.current = null;
    setCountdown(null);
  }, []);
  /** 박자로 세던 카운트를 그만둔다 */
  const stopCountIn = useCallback(() => {
    if (!countInRef.current) return;
    countInRef.current = null;
    setCountdown(null);
  }, []);
  /** 재생 위치를 옮긴 뒤 다시 틀려고 예약해 둔 것을 취소한다 */
  const cancelScrub = useCallback(() => {
    window.clearTimeout(scrubRef.current.timer);
    scrubRef.current.active = false;
  }, []);
  // 음원을 바꾸거나 화면을 떠나면 세던 카운트 · 다시 틀기 예약 · 기다리던 시작도 멈춘다 (불러오기를 기다리던 것은 새 음원을 이어서 기다린다)
  useEffect(
    () => () => {
      stopSeconds();
      cancelScrub();
      if (!pendingPlayRef.current) dropStart();
    },
    [assetId, stopSeconds, cancelScrub, dropStart],
  );
  // 재생이 끝나거나 멈추면 박자 카운트도 끝
  useEffect(() => {
    if (!playing) stopCountIn();
  }, [playing, stopCountIn]);

  const startPlayback = useEvent(async (start) => {
    dropStart();
    const turn = startTurnRef.current;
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
    if (started) setPlaying(true);
    else onFail();
  });

  const planAt = (start) => planCountIn({ grid: countInBeats ? grid : null, startAt: start, endMs, option: countdownSec });

  /** 초로 세는 시작 카운트: 멈춘 채 세고 끝나면 start 부터 재생 */
  const countBySeconds = (start) => {
    // 카운트 뒤의 play()는 터치 직후가 아니라 iOS가 막을 수 있어, 지금 한 번 열어 둔다
    if (audioReady) {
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
    }
    position.set(start);
    const option = countInSeconds(countdownSec);
    const total = countInLength(option);
    let k = 0;
    const count = () => {
      setCountdown(countInNumber(option, k));
      clicks.beep(total - k === 1 ? "go" : "count");
    };
    count();
    secondsTimerRef.current = window.setInterval(() => {
      k += 1;
      if (k < total) {
        count();
        return;
      }
      stopSeconds();
      void startPlayback(start);
    }, 1000);
  };

  /** 반복 구간의 처음으로: 이어서 틀 위치. 시작 카운트를 켜 뒀으면 되돌 때도 센다 (초로 세면 멈추고 null) */
  const wrapLoop = useEvent((start) => {
    if (countdownSec <= 0) return start;
    const plan = planAt(start);
    if (plan) {
      countInRef.current = plan.countIn;
      return plan.from;
    }
    audio?.pause();
    setPlaying(false);
    countBySeconds(start);
    return null;
  });

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    let shown = null;
    let { version } = beatRef.current;
    const music = audioReady ? createAudioClock(audio) : freeClock;
    const restart = () => {
      clicks.drop();
      music.reset();
    };
    const seek = (t) => {
      restart();
      position.set(t);
      if (!audioReady) {
        freeClock.start(t);
        return;
      }
      audio.currentTime = t / 1000;
      if (audio.paused) audio.play().catch(() => setPlaying(false));
    };
    /** 박자로 세는 중이면 지금 숫자를 보인다 */
    const showCount = (t, now) => {
      const countIn = countInRef.current;
      if (!countIn) return;
      if (!now || countInDone(countIn, t)) {
        shown = null;
        stopCountIn();
        return;
      }
      const number = countInAt(countIn, t, now);
      if (number === shown) return;
      shown = number;
      setCountdown(number);
    };
    const tick = () => {
      if (version !== beatRef.current.version) {
        version = beatRef.current.version;
        restart();
      }
      const t = music.now();
      const { grid: now, on } = beatRef.current;
      showCount(t, now);
      if (on) clicks.wake();
      // 음원이 아직 소리 내기 전이면 박 예약을 미룬다 (움직이기 시작한 뒤 실제 시각으로)
      if (now && music.started()) {
        clicks.schedule({ t, rate: music.rate(), grid: now, on, countIn: countInRef.current, quiet: scrubRef.current.active });
      }
      const ended = audioReady && audio.ended;
      const range = activeLoop(loopRef.current, endMs);
      if (range && (t >= range.end || t >= endMs || ended)) {
        const from = wrapLoop(range.start);
        if (from == null) return;
        seek(from);
      } else if (ended || t >= endMs) {
        if (!ended) audio?.pause();
        position.set(ended ? t : endMs);
        setPlaying(false);
        return;
      } else {
        position.set(t);
      }
      raf = window.requestAnimationFrame(tick);
    };
    // 백그라운드에서 돌아오면: 잠든 소리 장치를 깨우고, 밀린 박을 몰아서 치지 않게 박 위치를 다시 잡는다
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      clicks.resume();
      restart();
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
  }, [playing, audioReady, audio, endMs, position, clicks, freeClock, wrapLoop, stopCountIn]);

  const stop = useEvent(() => {
    if (!playing) return;
    cancelScrub();
    audio?.pause();
    setPlaying(false);
    stopCountIn();
  });

  const toggle = useEvent(async () => {
    // 준비 중에 다시 누르면 취소
    if (waitingRef.current) {
      pendingPlayRef.current = false;
      dropStart();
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
    if (secondsTimerRef.current) {
      stopSeconds();
      return;
    }
    const start = loopStartPoint(time.get(), loop, endMs);
    // 박 소리는 재생 중(터치 밖)에 나므로, 누른 지금 소리 장치를 깨워 둔다 (iOS)
    await clicks.ready(WAKE_LIMIT_MS);
    const plan = planAt(start);
    if (plan?.countIn) countInRef.current = plan.countIn;
    if (plan || countdownSec <= 0) await startPlayback(plan ? plan.from : start);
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
    if (secondsTimerRef.current) stopSeconds();
    void startPlayback(loopStartPoint(time.get(), NO_LOOP, endMs));
  });

  /** 재생 위치를 t 로 옮긴다. last: 갈 수 있는 끝 (방금 늘어난 대형은 지금 끝보다 뒤일 수 있다) */
  const seek = useEvent((t, last = endMs) => {
    // 카운트 중에 위치를 바꾸면 카운트는 취소한다
    if (secondsTimerRef.current) stopSeconds();
    stopCountIn();
    const next = Math.min(Math.max(0, t), last);
    if (playing) {
      const scrub = scrubRef.current;
      scrub.active = true;
      // 옮기는 동안은 음원을 멈춰 둔다 (소리도 안 나고, 시계도 새 위치에서 다시 잡는다)
      if (audioReady) audio.pause();
      clicks.drop();
      window.clearTimeout(scrub.timer);
      scrub.timer = window.setTimeout(() => {
        // 손을 멈추면: 멈춤 → 재생과 똑같이 새 위치의 구간 템포 · 박을 찾아 메트로놈과 같이 다시 튼다
        scrub.active = false;
        setPlaying(false);
        void startPlayback(next);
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
