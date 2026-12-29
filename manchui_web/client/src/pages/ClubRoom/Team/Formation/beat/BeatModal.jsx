import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  IoAdd,
  IoChevronBack,
  IoClose,
  IoPause,
  IoPlay,
  IoRemove,
  IoTrashOutline,
  IoCutOutline,
  IoHandLeftOutline,
  IoSparklesOutline,
  IoVolumeMediumOutline,
  IoVolumeMuteOutline,
} from "react-icons/io5";
import { BPM_MAX, BPM_MIN, gridSectionAt, tapTempo } from "../model/formationModel";
import BeatWave from "./BeatWave";
import { formatClock } from "./clock";
import SectionBar from "./SectionBar";
import { useBpmNow } from "./useBpmNow";
import { BEAT_DISPLAYS } from "../model/editorSettings";
import { useTicker } from "../playback/useTicker";
import PillSwitch from "../ui/PillSwitch";
import Segments from "../ui/Segments";
import { settleInput, useBackdrop, useEscape } from "../ui/useDismiss";
import { t } from "../model/i18n";

/** 첫 박 위치 표시: 1234 → "1.23s" */
function formatOffset(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

/** 도우미가 가리킬 이름. 박자 카운트를 켜야 바꿀 수 있다 */
const TAB_SPOTS = { sync: "beat-tempo", display: "beat-sound" };

/** 재생 위치의 템포 */
const BpmNow = ({ beat }) => useBpmNow(beat.time, beat.grid);

/**
 * 박자 카운트 설정 모달 (부가기능). 탭: 박 맞추기(템포 + 첫 박) · 표시 · 소리(카운트 모양 · 소리)
 * beat: { enabled, onEnabled, bpm, offsetMs, canEdit, metronome, onMetronome, musicOff, onMusicOff,
 *         clickVolume, onClickVolume, onBpm, onMarkOne, onNudge, playing, onListen, onTapStop,
 *         assetId, getSource, time(재생 위치 시계), grid, onSeek,
 *         display, onDisplay, flashOne, onFlashOne, onAnalyze, analyzing, canAnalyze, message }
 * onBack: 재생 설정 창에서 넘어왔을 때만. 그 창으로 돌아간다 (Esc 도 한 단계씩)
 */
const BeatModal = ({ beat, onBack, onClose }) => {
  // 아래에 깔린 재생 설정 창보다 먼저 받는다
  useEscape(() => (onBack ?? onClose)(), { top: true });
  const backdrop = useBackdrop(onClose);
  /** 적던 BPM 을 반영하고 나간다 */
  const leave = (to) => () => {
    settleInput();
    to();
  };

  const bpm = beat.bpm;
  const tabs = [
    ["sync", t("박 맞추기")],
    ["display", t("표시 · 소리")],
  ];
  const [tab, setTab] = useState("sync");
  // 템포 구간: 고른 구간의 BPM · 1박을 고친다 (처음엔 재생 위치의 구간)
  const sections = beat.sections ?? [];
  const nowSec = useTicker(beat.time, (t) => (beat.grid ? gridSectionAt(t, beat.grid) : 0));
  const [picked, setPicked] = useState(nowSec);
  const sec = Math.min(picked, Math.max(0, sections.length - 1));
  const secBpm = sections[sec]?.bpm ?? bpm;
  const secOne = sections[sec]?.offsetMs ?? beat.offsetMs;
  // 구간 막대: 곡 길이 기준 (없으면 마지막 구간 뒤 30초까지)
  const total = Math.max(beat.durationMs || 0, (sections[sections.length - 1]?.startMs ?? 0) + 30000, 1);
  // 재생 위치가 다른 구간으로 넘어가면 그 구간을 고른다 (템포 칸도 따라 바뀜)
  useEffect(() => {
    setPicked(nowSec);
  }, [nowSec]);
  // 수동으로 찾기: 음악에 맞춰 박마다 누른 시각(ms, 실제 시계). 2초 넘게 쉬면 새로 센다
  const [tapOpen, setTapOpen] = useState(false);
  const [taps, setTaps] = useState([]);
  const tapResult = tapTempo(taps, null);
  const tap = () => {
    const now = performance.now();
    setTaps((prev) => (prev.length && now - prev[prev.length - 1] > 2000 ? [now] : [...prev.slice(-15), now]));
  };
  useEffect(() => {
    setTaps([]);
  }, [sec]);
  const sound = beat.musicOff ? "only" : beat.metronome ? "on" : "off";

  return createPortal(
    <div className="fmPreset fmBeatModal" role="presentation" {...backdrop}>
      <div className="fmPreset__dialog fmBeatModal__dialog" role="dialog" aria-modal="true" aria-label={t("박자 카운트")}>
        <header className={`fmPreset__head${onBack ? " fmBeatModal__head--back" : ""}`}>
          {onBack ? (
            <button type="button" className="fmIconBtn" onClick={leave(onBack)} aria-label={t("재생 설정으로")} title={t("재생 설정으로")}>
              <IoChevronBack aria-hidden />
            </button>
          ) : null}
          <h2>{t("박자 카운트")}</h2>
          <div className="fmBeatModal__headRight">
            <span data-spot="beat-on">
              <PillSwitch
                tone="color"
                label={t("박자 카운트 켜기")}
                text={beat.enabled ? t("켜짐") : t("꺼짐")}
                checked={beat.enabled}
                onChange={beat.onEnabled}
              />
            </span>
            <button type="button" className="fmIconBtn" onClick={leave(onClose)} aria-label={t("닫기")}>
              <IoClose aria-hidden />
            </button>
          </div>
        </header>

        <div className="fmBeatModal__tabs" role="tablist" aria-label={t("박자 카운트 설정")}>
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              data-spot={beat.enabled ? TAB_SPOTS[key] : undefined}
              className={`fmBeatModal__tab${tab === key ? " fmBeatModal__tab--on" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
              {key === "sync" && bpm ? <span className="fmBeatModal__tabMeta"><BpmNow beat={beat} /></span> : null}
            </button>
          ))}
        </div>

        <div className={`fmBeatModal__body${beat.enabled ? "" : " fmBeatModal__body--off"}`}>
          {tab === "sync" && beat.canEdit ? (
            <section className="fmBeatModal__group fmFirst">
              <div className="fmSecHead">
                <p className="fmBeatModal__label">
                  {sections.length > 1 ? t("템포 구간 {at} / {all}", { at: sec + 1, all: sections.length }) : t("템포 · 박 위치")}
                </p>
                {bpm ? (
                  <button
                    type="button"
                    className="fmSecHead__btn"
                    onClick={() => {
                      const i = beat.onAddSection();
                      if (i != null) setPicked(i);
                    }}
                    title={t("재생 위치에서 템포 전환")}
                  >
                    <IoCutOutline aria-hidden /> {t("여기서 템포 전환")}
                  </button>
                ) : null}
                {sec > 0 ? (
                  <button
                    type="button"
                    className="fmSecHead__btn fmSecHead__btn--danger"
                    onClick={() => {
                      beat.onRemoveSection(sec);
                      setPicked(sec - 1);
                    }}
                    aria-label={t("구간 {n} 지우기", { n: sec + 1 })}
                    title={t("이 구간 지우기")}
                  >
                    <IoTrashOutline aria-hidden />
                  </button>
                ) : null}
              </div>
              <div className="fmSecTempo">
                <label className="fmSecTempo__bpm">
                  <input
                    key={`${sec}-${secBpm ?? "none"}`}
                    type="number"
                    inputMode="decimal"
                    min={BPM_MIN}
                    max={BPM_MAX}
                    step="0.1"
                    defaultValue={secBpm ?? ""}
                    placeholder="—"
                    onBlur={(e) => beat.onBpm(e.target.value, sec)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    aria-label={sections.length > 1 ? t("구간 {n} BPM", { n: sec + 1 }) : "BPM"}
                  />
                  <span>BPM</span>
                </label>
                <button type="button" className="fmSecTempo__btn" disabled={!secBpm} onClick={() => beat.onBpm(secBpm / 2, sec)} title={t("절반")}>
                  ÷2
                </button>
                <button type="button" className="fmSecTempo__btn" disabled={!secBpm} onClick={() => beat.onBpm(secBpm * 2, sec)} title={t("두 배")}>
                  ×2
                </button>
                <span className="fmSecTempo__gap" />
                <button
                  type="button"
                  className="fmSecTempo__btn"
                  disabled={!beat.canAnalyze || beat.analyzing}
                  onClick={() => beat.onAnalyze(sec)}
                  title={sections.length > 1 ? t("이 구간 템포를 음원에서 찾기") : t("음원에서 템포 찾기")}
                >
                  <IoSparklesOutline aria-hidden /> {beat.analyzing ? t("분석 중…") : t("자동")}
                </button>
                <button
                  type="button"
                  className={`fmSecTempo__btn${tapOpen ? " fmSecTempo__btn--on" : ""}`}
                  onClick={() => {
                    setTapOpen((open) => !open);
                    setTaps([]);
                  }}
                  aria-expanded={tapOpen}
                  title={t("박마다 눌러서 템포 찾기")}
                >
                  <IoHandLeftOutline aria-hidden /> {t("수동")}
                </button>
              </div>
              {tapOpen ? (
                <div className="fmTapFind">
                  <p className="fmTapFind__hint">
                    {t("박자에 맞춰 네 번 이상 누르기")}
                  </p>
                  <div className="fmTapFind__row">
                    {beat.playing ? (
                      <button type="button" className="fmIconBtn" onClick={beat.onTapStop} aria-label={t("멈추기")}>
                        <IoPause aria-hidden />
                      </button>
                    ) : (
                      <button type="button" className="fmIconBtn" onClick={beat.onListen} aria-label={t("재생")}>
                        <IoPlay aria-hidden />
                      </button>
                    )}
                    <button type="button" className="fmTapFind__pad" onPointerDown={tap}>
                      {tapResult ? `${tapResult.bpm}` : taps.length ? `${taps.length}` : t("탭")}
                      <small>{tapResult ? "BPM" : taps.length ? t("번") : t("박마다")}</small>
                    </button>
                  </div>
                  <div className="fmTapFind__row">
                    <button type="button" className="fmBpm__btn" onClick={() => setTaps([])} disabled={!taps.length}>
                      {t("다시")}
                    </button>
                    <button
                      type="button"
                      className="fmBpm__btn fmTapFind__apply"
                      disabled={!tapResult}
                      onClick={() => {
                        beat.onBpm(tapResult.bpm, sec);
                        setTaps([]);
                        setTapOpen(false);
                      }}
                    >
                      {tapResult ? t("{bpm} BPM 적용", { bpm: tapResult.bpm }) : t("적용")}
                    </button>
                  </div>
                </div>
              ) : null}
              {beat.message ? <p className="fmAudio__menuHint">{beat.message}</p> : null}
              <SectionBar time={beat.time} sections={sections} picked={sec} totalMs={total} onSeek={beat.onSeek} />
              {beat.assetId && !beat.synced ? (
                <p className="fmSyncBadge">
                  {beat.rateOff ? t("배속에서는 메트로놈이 조금 어긋날 수 있어요") : t("음원 준비 중")}
                </p>
              ) : null}
              {bpm ? null : <p className="fmTapHint">{t("아직 템포가 없어요")}</p>}
              <BeatWave
                assetId={beat.assetId}
                getSource={beat.getSource}
                grid={beat.grid}
                onMoveBoundary={(i, atMs) => {
                  beat.onMoveSection(i, atMs);
                  setPicked(i);
                }}
                onShift={(i, deltaMs) => {
                  setPicked(i);
                  beat.onNudge(deltaMs, i);
                }}
                time={beat.time}
                onSeek={beat.onSeek}
              />
              <div className="fmFirst__bar">
                {beat.playing ? (
                  <button type="button" className="fmFirst__play" onClick={beat.onTapStop} aria-label={t("멈추기")} title={t("멈추기")}>
                    <IoPause aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="fmFirst__play fmFirst__play--go"
                    onClick={beat.onListen}
                    disabled={!bpm}
                    aria-label={t("메트로놈과 들어보기")}
                    title={t("메트로놈과 들어보기")}
                  >
                    <IoPlay aria-hidden />
                  </button>
                )}
                {bpm ? (
                  <div className="fmFirst__nudge" role="group" aria-label={t("1박 미세 조정")}>
                    <button type="button" onClick={() => beat.onNudge(-10, sec)} aria-label={t("10ms 앞으로")} title={t("10ms 앞으로")}>
                      <IoRemove aria-hidden />
                    </button>
                    <span title={sections.length > 1 ? t("구간 {n}의 1박 (곡 전체 기준)", { n: sec + 1 }) : t("1박 (곡 전체 기준)")}>{formatOffset(secOne)}</span>
                    <button type="button" onClick={() => beat.onNudge(10, sec)} aria-label={t("10ms 뒤로")} title={t("10ms 뒤로")}>
                      <IoAdd aria-hidden />
                    </button>
                  </div>
                ) : null}
                {bpm ? (
                  <button type="button" className="fmBpm__btn fmFirst__mark" onClick={() => beat.onMarkOne(sec)}>
                    {t("여기를 1박으로")}
                  </button>
                ) : null}
              </div>
              {bpm ? (
                <p className="fmTapHint fmTapHint--guide">
                  {t("빨간 선 1박 · 보라 선 구간 시작 · 끌어서 옮기기")}
                </p>
              ) : null}
            </section>
          ) : null}

          {tab === "sync" && !beat.canEdit ? (
            <section className="fmBeatModal__group">
              {beat.canEdit ? null : (
                <p className="fmBpm__readonly">
                  {bpm
                    ? sections.map((s, i) => (i === 0 ? `${s.bpm} BPM` : t("{time}부터 {bpm} BPM", { time: formatClock(s.startMs), bpm: s.bpm }))).join(" → ")
                    : t("아직 템포가 없어요")}
                </p>
              )}
            </section>
          ) : null}


          {tab === "display" ? (
            <section className="fmBeatModal__group">
              <p className="fmBeatModal__label">{t("카운트 표시")}</p>
              <Segments label={t("카운트 표시")} options={BEAT_DISPLAYS.map(([key, text]) => [key, t(text)])} value={beat.display} onChange={beat.onDisplay} />
              <label className="fmBeatModal__row">
                <span>{t("1박마다 무대 테두리 깜빡이기")}</span>
                <PillSwitch as="span" checked={beat.flashOne} onChange={beat.onFlashOne} />
              </label>
              {!bpm ? <p className="fmBpm__readonly">{t("아직 템포가 없어요")}</p> : null}
              {bpm ? (
                <>
                  <p className="fmBeatModal__label">{t("박 소리")}</p>
                  <Segments
                    label={t("박 소리")}
                    options={[
                      ["off", t("끔")],
                      ["on", t("음악 + 메트로놈")],
                      ["only", t("메트로놈만")],
                    ]}
                    value={sound}
                    onChange={(value) => {
                      beat.onMetronome(value !== "off");
                      beat.onMusicOff(value === "only");
                    }}
                  />
                  <p className="fmBeatModal__label">{t("메트로놈 볼륨")}</p>
                  <div className={`fmVolume${sound === "off" ? " fmVolume--dim" : ""}`}>
                    <button
                      type="button"
                      className="fmIconBtn fmVolume__mute"
                      onClick={() => beat.onClickVolume(beat.clickVolume > 0 ? 0 : 0.7)}
                      aria-label={beat.clickVolume > 0 ? t("메트로놈 음소거") : t("메트로놈 소리 켜기")}
                    >
                      {beat.clickVolume > 0 ? <IoVolumeMediumOutline aria-hidden /> : <IoVolumeMuteOutline aria-hidden />}
                    </button>
                    <input
                      type="range"
                      className="fmRate__slider"
                      min="0"
                      max="1"
                      step="0.05"
                      value={beat.clickVolume}
                      onChange={(e) => beat.onClickVolume(Number(e.target.value))}
                      aria-label={t("메트로놈 볼륨")}
                    />
                    <span className="fmVolume__value">{Math.round(beat.clickVolume * 100)}</span>
                  </div>
                </>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default BeatModal;
