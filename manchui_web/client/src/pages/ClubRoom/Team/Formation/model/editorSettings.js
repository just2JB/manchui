import { COUNTDOWN_OPTIONS, clampRate } from "./formationModel.js";
import { cleanSync } from "./soundSync.js";
import { k } from "./i18n.js";

/** 이 브라우저에 기억하는 편집기 설정 */

/** 무대 오른쪽 위 카운트 표시 방법 */
export const BEAT_DISPLAYS = [
  ["dots", k("점 + 숫자")],
  ["big", k("큰 숫자")],
  ["small", k("작게")],
  ["off", k("숨김")],
];

const unit = (raw) => (Number.isFinite(Number(raw)) ? Math.min(1, Math.max(0, Number(raw))) : null);
const oneOf = (options) => (raw) => (options.includes(Number(raw)) ? Number(raw) : null);
const flag = (key) => ({ key, fallback: 0, clean: oneOf([0, 1]) });

/**
 * clean: 쓸 수 있는 값으로 고친다 (못 쓰면 null)
 * @typedef {{ key: string, fallback: any, clean: (raw: unknown) => any }} Setting
 */
export const SETTINGS = {
  /** 관객 자리를 위쪽에 두고 보기 */
  flipped: flag("manchui.formation.flipped"),
  /** 좌우 반전 (재생 모드): 연습실 거울 앞에서 보듯. 저장 좌표는 그대로 */
  mirrored: flag("manchui.formation.mirror"),
  rate: { key: "manchui.formation.rate", fallback: 1, clean: clampRate },
  volume: { key: "manchui.formation.volume", fallback: 1, clean: unit },
  /** 소리 싱크 (ms): + 면 소리를 앞당긴다 (model/soundSync.js) */
  soundSync: { key: "manchui.formation.soundSync", fallback: 0, clean: cleanSync },
  countdown: { key: "manchui.formation.countdown", fallback: 0, clean: oneOf(COUNTDOWN_OPTIONS) },
  /** 시작 카운트를 박자로 셀지 (박자 카운트를 켰을 때만). 기본은 초 */
  countInBeats: flag("manchui.formation.countInBeats"),
  /** 박자 카운트: 켜 둘 때만 무대 카운트 · 박 소리 · 박자로 세기가 동작한다 */
  beat: flag("manchui.formation.beat"),
  beatDisplay: {
    key: "manchui.formation.beatDisplay",
    fallback: "dots",
    clean: (raw) => (BEAT_DISPLAYS.some(([value]) => value === raw) ? raw : null),
  },
  /** 1박마다 무대 테두리 깜빡이기 */
  flashOne: flag("manchui.formation.flashOne"),
  metronome: flag("manchui.formation.metronome"),
  /** 음악 소리를 끄고 박만 (박자가 있을 때만) */
  musicOff: flag("manchui.formation.musicOff"),
  clickVolume: { key: "manchui.formation.clickVolume", fallback: 0.7, clean: unit },
};

/* localStorage 를 못 쓰는 환경(사생활 보호 모드 등)에서도 화면은 그대로 동작한다 */

/** @param {Setting} setting */
export function readSetting({ key, fallback, clean }) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : (clean(raw) ?? fallback);
  } catch {
    return fallback;
  }
}

/** @param {Setting} setting */
export function writeSetting({ key }, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // 저장 못 해도 이번 화면에서는 그대로 쓴다
  }
}

/** 켜고 끄는 설정은 0 · 1 로 남긴다 */
export const readFlag = (setting) => readSetting(setting) === 1;
