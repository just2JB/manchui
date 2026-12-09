import React from "react";
import { IoClose } from "react-icons/io5";
import {
  COUNTDOWN_OPTIONS,
  RATE_MAX,
  RATE_MIN,
  RATE_PRESETS,
  RATE_STEP,
  formatRate,
  formatTime,
} from "./formationModel";


/**
 * 재생 설정: 배속 · 반복 구간 · 재생 전 카운트. (박자 카운트 설정은 무대 오른쪽 위 버튼 → 모달)
 * beat: { enabled, onEnabled, bpm, offsetMs, canEdit, metronome, onMetronome, onBpm, onMarkOne, onNudge, onAnalyze, analyzing, canAnalyze, message }
 * 편집 모드에서는 음원 버튼 메뉴 안에, 재생 모드에서는 화면에 바로 펼쳐 둔다.
 */
const PlaybackSettings = ({
  rate,
  onRate,
  loop,
  onLoopPoint,
  onLoopToggle,
  onLoopClear,
  countdownSec,
  onCountdownSec,
  beat,
}) => {
  const bpm = beat?.bpm ?? null;
  // 박자 기능을 켜고 '박자로 세기'를 고르면 박, 아니면 초
  const canBeatCount = Boolean(beat?.enabled && bpm);
  const beatCount = canBeatCount && beat.countInBeats;
  const loopReady = loop.start != null && loop.end != null;
  return (
    <>
      <section className="fmAudio__section">
        <div className="fmAudio__rowHead">
          <p className="fmAudio__menuTitle">배속</p>
          <strong className="fmRate__value">{formatRate(rate)}</strong>
        </div>
        <div className="fmRate">
          <input
            type="range"
            className="fmRate__slider"
            min={RATE_MIN}
            max={RATE_MAX}
            step={RATE_STEP}
            value={rate}
            list="fm-rate-marks"
            onChange={(e) => onRate(e.target.value)}
            aria-label="배속"
            aria-valuetext={formatRate(rate)}
          />
          {/* 1배 등 자주 쓰는 값에 눈금 */}
          <datalist id="fm-rate-marks">
            {RATE_PRESETS.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        </div>
      </section>


      <section className="fmAudio__section">
        <div className="fmAudio__rowHead">
          <p className="fmAudio__menuTitle">반복 구간</p>
          <label className="fmSwitch">
            <input
              type="checkbox"
              checked={loop.on && loopReady}
              disabled={!loopReady}
              onChange={(e) => onLoopToggle(e.target.checked)}
            />
            <span>반복</span>
          </label>
        </div>
        <div className="fmLoopPoints">
          <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("start")}>
            <span>시작</span>
            <strong>{loop.start != null ? formatTime(loop.start) : "—"}</strong>
          </button>
          <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("end")}>
            <span>끝</span>
            <strong>{loop.end != null ? formatTime(loop.end) : "—"}</strong>
          </button>
          {loop.start != null || loop.end != null ? (
            <button type="button" className="fmIconBtn" onClick={onLoopClear} aria-label="반복 구간 지우기" title="지우기">
              <IoClose aria-hidden />
            </button>
          ) : null}
        </div>
        <p className="fmAudio__menuHint">타임라인을 원하는 곳에 두고 시작·끝을 누르면 지금 위치로 찍혀요.</p>
      </section>

      <section className="fmAudio__section">
        <div className="fmAudio__rowHead">
          <p className="fmAudio__menuTitle">재생 전 카운트</p>
          {canBeatCount ? (
            <label className="fmSwitch">
              <input
                type="checkbox"
                checked={beat.countInBeats}
                onChange={(e) => beat.onCountInBeats(e.target.checked)}
              />
              <span>박자로 세기</span>
            </label>
          ) : null}
        </div>
        <div className="fmSeg" role="radiogroup" aria-label="재생 전 카운트">
          {COUNTDOWN_OPTIONS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={countdownSec === value}
              className={`fmSeg__btn${countdownSec === value ? " fmSeg__btn--on" : ""}`}
              onClick={() => onCountdownSec(value)}
            >
              {value === 0 ? "끔" : `${value}${beatCount ? "박" : "초"}`}
            </button>
          ))}
        </div>
      </section>

    </>
  );
};

export default PlaybackSettings;
