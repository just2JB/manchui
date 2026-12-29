import React, { useState } from "react";
import {
  IoAdd,
  IoClose,
  IoHeadsetOutline,
  IoPulseOutline,
  IoRemove,
  IoRepeat,
  IoSpeedometerOutline,
  IoStopwatchOutline,
} from "react-icons/io5";
import {
  COUNTDOWN_OPTIONS,
  RATE_MAX,
  RATE_MIN,
  RATE_PRESETS,
  RATE_STEP,
  formatRate,
  formatTime,
} from "../model/formationModel";
import { useBpmNow } from "../beat/useBpmNow";
import { shownCountIn } from "../model/countIn";
import { syncMark } from "../model/soundSync";
import { OptionCard, OptionTile, OptionTiles } from "../ui/OptionTiles";
import PillSwitch from "../ui/PillSwitch";
import SyncDetail from "./SyncDetail";
import { t } from "../model/i18n";

/** 박자 카운트 타일: 재생 위치의 템포를 보여 주고, 누르면 박자 창 */
const BeatTile = ({ beat }) => {
  const bpm = useBpmNow(beat.time, beat.grid);
  return (
    <OptionTile
      icon={IoPulseOutline}
      label={t("박자 카운트")}
      value={beat.enabled ? `${bpm ?? t("켜짐")}` : t("꺼짐")}
      active={beat.enabled}
      spot="beat"
      onClick={beat.onOpen}
    />
  );
};

/**
 * '재생 옵션' 카드: 배속 · 구간 반복 · 재생 전 카운트 · 박자 카운트 · 소리 싱크.
 * 타일을 누르면 카드 아래에 그 설정이 펼쳐진다 (한 번에 하나). 박자 카운트는 모달을 연다.
 * countIn: 지금 시작 카운트 (shownCountIn) · beat: 박자 카운트 (beat/useBeat.js 의 props)
 * only: "loop" | "count" 이면 카드 · 타일 없이 그 설정만 (재생 줄 버튼에서 여는 창)
 */
const PlaybackSettings = ({
  rate,
  onRate,
  loop,
  onLoopPoint,
  onLoopToggle,
  onLoopClear,
  countIn,
  onCountdownSec,
  soundSync,
  onSoundSync,
  beat,
  only = null,
}) => {
  const [detail, setDetail] = useState(null); // "rate" | "loop" | "count" | "sync" | null
  // 박자 카운트를 켜야 박자로 셀 수 있다. 초로 셀 때는 고를 수 없는 것(5·6·7·8)을 뺀다
  const canBeatCount = Boolean(beat.enabled && beat.bpm);
  const countOptions = COUNTDOWN_OPTIONS.map((value) => ({
    value,
    shown: shownCountIn(value, canBeatCount && beat.countInBeats),
  })).filter(({ value, shown }) => shown.value === value);
  const loopReady = loop.start != null && loop.end != null;
  const loopOn = loop.on && loopReady;
  const toggle = (key) => setDetail((d) => (d === key ? null : key));
  const shown = only ?? detail;
  const detailEl = (
    <>
        {shown === "rate" ? (
          <div className="fmOptDetail">
            <div className="fmOptDetail__head">
              <span>{t("배속")}</span>
              <strong>{formatRate(rate)}</strong>
            </div>
            <div className="fmRate">
              <button
                type="button"
                className="fmIconBtn"
                onClick={() => onRate(rate - RATE_STEP)}
                disabled={rate <= RATE_MIN}
                aria-label={t("느리게")}
              >
                <IoRemove aria-hidden />
              </button>
              <input
                type="range"
                className="fmRate__slider"
                min={RATE_MIN}
                max={RATE_MAX}
                step={RATE_STEP}
                value={rate}
                onChange={(e) => onRate(e.target.value)}
                aria-label={t("배속")}
                aria-valuetext={formatRate(rate)}
              />
              <button
                type="button"
                className="fmIconBtn"
                onClick={() => onRate(rate + RATE_STEP)}
                disabled={rate >= RATE_MAX}
                aria-label={t("빠르게")}
              >
                <IoAdd aria-hidden />
              </button>
            </div>
            <div className="fmChips">
              {RATE_PRESETS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`fmChip fmChip--grow${rate === value ? " fmChip--on" : ""}`}
                  onClick={() => onRate(value)}
                >
                  {formatRate(value)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {shown === "loop" ? (
          <div className="fmOptDetail">
            <div className="fmOptDetail__head">
              <span>{t("구간 반복")}</span>
              <PillSwitch tone="loop" label={t("구간 반복")} checked={loopOn} disabled={!loopReady} onChange={onLoopToggle} />
            </div>
            <div className="fmLoopPoints">
              <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("start")}>
                <span>{t("시작")}</span>
                {loop.start != null ? <strong>{formatTime(loop.start)}</strong> : <span>{t("지금 위치로")}</span>}
              </button>
              <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("end")}>
                <span>{t("끝")}</span>
                {loop.end != null ? <strong>{formatTime(loop.end)}</strong> : <span>{t("지금 위치로")}</span>}
              </button>
              {loop.start != null || loop.end != null ? (
                <button type="button" className="fmIconBtn" onClick={onLoopClear} aria-label={t("반복 구간 지우기")} title={t("지우기")}>
                  <IoClose aria-hidden />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {shown === "count" ? (
          <div className="fmOptDetail">
            <div className="fmOptDetail__head">
              <span>{t("재생 전 카운트")}</span>
              {canBeatCount ? (
                <PillSwitch text={t("박자로 세기")} checked={beat.countInBeats} onChange={beat.onCountInBeats} />
              ) : null}
            </div>
            <div className="fmChips" role="radiogroup" aria-label={t("재생 전 카운트")}>
              {countOptions.map(({ value, shown: { text } }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={countIn.value === value}
                  className={`fmChip fmChip--grow${countIn.value === value ? " fmChip--on" : ""}`}
                  onClick={() => onCountdownSec(value)}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {shown === "sync" ? <SyncDetail ms={soundSync} onChange={onSoundSync} /> : null}
    </>
  );
  if (only) return detailEl;

  return (
    <OptionCard title={t("재생 옵션")}>
      <OptionTiles>
        <OptionTile
          icon={IoSpeedometerOutline}
          label={t("배속")}
          value={formatRate(rate)}
          active={rate !== 1}
          open={detail === "rate"}
          spot="opt-rate"
          onClick={() => toggle("rate")}
        />
        <OptionTile
          icon={IoRepeat}
          label={t("구간 반복")}
          className="fmTile--loop"
          value={loopOn ? t("켜짐") : loopReady ? t("꺼짐") : t("설정#하기")}
          active={loopOn}
          open={detail === "loop"}
          spot="opt-loop"
          onClick={() => toggle("loop")}
        />
        <OptionTile
          icon={IoStopwatchOutline}
          label={t("시작 카운트")}
          value={countIn.text}
          active={countIn.on}
          open={detail === "count"}
          spot="opt-count"
          onClick={() => toggle("count")}
        />
        <BeatTile beat={beat} />
        <OptionTile
          icon={IoHeadsetOutline}
          label={t("소리 싱크")}
          value={syncMark(soundSync)}
          active={soundSync !== 0}
          open={detail === "sync"}
          spot="opt-sync"
          onClick={() => toggle("sync")}
        />
      </OptionTiles>

      {detailEl}
    </OptionCard>
  );
};

export default PlaybackSettings;
