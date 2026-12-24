/**
 * 대형 편집기 화면 설정을 브라우저에 기억해 두는 도우미.
 * localStorage 를 못 쓰는 환경(사생활 보호 모드 등)에서도 화면은 그대로 동작한다.
 */
import { clampRate } from "../model/formationModel";

export const FLIP_STORAGE_KEY = "manchui.formation.flipped";
export const MIRROR_STORAGE_KEY = "manchui.formation.mirror";
export const RATE_STORAGE_KEY = "manchui.formation.rate";
export const COUNTDOWN_STORAGE_KEY = "manchui.formation.countdown";
export const METRONOME_STORAGE_KEY = "manchui.formation.metronome";
export const MUSIC_OFF_STORAGE_KEY = "manchui.formation.musicOff";
export const BEAT_STORAGE_KEY = "manchui.formation.beat";
export const VOLUME_STORAGE_KEY = "manchui.formation.volume";
export const COUNT_IN_BEATS_STORAGE_KEY = "manchui.formation.countInBeats";
export const CLICK_VOLUME_STORAGE_KEY = "manchui.formation.clickVolume";

/** 입력 칸에 글을 쓰는 중이면 단축키를 받지 않는다 */
export function isTypingTarget(target) {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable;
}

/** 0~1 값 (볼륨) */
export function readUnit(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
  } catch {
    return fallback;
  }
}

export function readFlipped() {
  try {
    return window.localStorage.getItem(FLIP_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** 좌우 반전 (재생 모드) */
export const readMirrored = () => readChoice(MIRROR_STORAGE_KEY, [0, 1], 0) === 1;

export function readRate() {
  try {
    const raw = window.localStorage.getItem(RATE_STORAGE_KEY);
    return raw == null ? 1 : clampRate(raw);
  } catch {
    return 1;
  }
}

/** 저장된 값이 허용 목록에 있을 때만 쓴다 */
export function readChoice(key, options, fallback) {
  try {
    const value = Number(window.localStorage.getItem(key));
    return options.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeChoice(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // 저장 못 해도 이번 화면에서는 그대로 쓴다
  }
}

export const BEAT_DISPLAY_STORAGE_KEY = "manchui.formation.beatDisplay";
export const FLASH_ONE_STORAGE_KEY = "manchui.formation.flashOne";
/** 무대 오른쪽 위 카운트 표시 방법 */
export const BEAT_DISPLAYS = [
  ["dots", "점 + 숫자"],
  ["big", "큰 숫자"],
  ["small", "작게"],
  ["off", "숨김"],
];

export function readBeatDisplay() {
  try {
    const value = window.localStorage.getItem(BEAT_DISPLAY_STORAGE_KEY);
    return BEAT_DISPLAYS.some(([v]) => v === value) ? value : "dots";
  } catch {
    return "dots";
  }
}
