import React, { useEffect, useRef, useState } from "react";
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
import { BPM_MAX, BPM_MIN, gridSectionAt, tapTempo } from "./formationModel";
import BeatWave from "./BeatWave";
import { BEAT_DISPLAYS } from "./editorStorage";

/** 첫 박 위치 표시: 1234 → "1.23s" */
function formatOffset(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

/** 구간 시작 표시: 92500 → "1:32" */
function formatClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * 박자 카운트 설정 모달 (부가기능). 탭: 박 맞추기(템포 + 첫 박) · 표시 · 소리(카운트 모양 · 소리)
 * beat: { enabled, onEnabled, bpm, offsetMs, canEdit, metronome, onMetronome, musicOff, onMusicOff,
 *         clickVolume, onClickVolume, onBpm, onMarkOne, onNudge, playing, onListen, onTapStop,
 *         assetId, getSource, timeMs, onSeek,
 *         display, onDisplay, flashOne, onFlashOne, now, onAnalyze, analyzing, canAnalyze, message }
 * onBack: 재생 설정 창에서 넘어왔을 때만. 그 창으로 돌아간다 (Esc 도 한 단계씩)
 */
const BeatModal = ({ beat, onBack, onClose }) => {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      (onBack ?? onClose)();
    };
    // 아래에 깔린 재생 설정 창보다 먼저 받는다
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onBack, onClose]);

  const bpm = beat.bpm;
  const tabs = [
    ["sync", "박 맞추기"],
    ["display", "표시 · 소리"],
  ];
  const [tab, setTab] = useState("sync");
  // 템포 구간: 고른 구간의 BPM · 1박을 고친다 (처음엔 재생 위치의 구간)
  const sections = beat.sections ?? [];
  const [picked, setPicked] = useState(() => (beat.grid ? gridSectionAt(beat.timeMs, beat.grid) : 0));
  const sec = Math.min(picked, Math.max(0, sections.length - 1));
  const secBpm = sections[sec]?.bpm ?? bpm;
  const secOne = sections[sec]?.offsetMs ?? beat.offsetMs;
  // 구간 막대: 곡 길이 기준 (없으면 마지막 구간 뒤 30초까지)
  // 구간 막대 = 재생바: 누르거나 끌어 재생 위치 이동
  const trackRef = useRef(null);
  const scrubRef = useRef(false);
  const scrubTo = (e) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    beat.onSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * total);
  };
  const total = Math.max(beat.durationMs || 0, (sections[sections.length - 1]?.startMs ?? 0) + 30000, 1);
  // 재생 위치가 다른 구간으로 넘어가면 그 구간을 고른다 (템포 칸도 따라 바뀜)
  const nowSec = beat.grid ? gridSectionAt(beat.timeMs, beat.grid) : 0;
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
    <div className="fmPreset fmBeatModal" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fmPreset__dialog fmBeatModal__dialog" role="dialog" aria-modal="true" aria-label="박자 카운트">
        <header className={`fmPreset__head${onBack ? " fmBeatModal__head--back" : ""}`}>
          {onBack ? (
            <button type="button" className="fmIconBtn" onClick={onBack} aria-label="재생 설정으로" title="재생 설정으로">
              <IoChevronBack aria-hidden />
            </button>
          ) : null}
          <h2>박자 카운트</h2>
          <div className="fmBeatModal__headRight">
            <label className={`fmPill fmPill--color${beat.enabled ? " fmPill--on" : ""}`}>
              <span className="fmPill__text">{beat.enabled ? "켜짐" : "꺼짐"}</span>
              <input
                type="checkbox"
                role="switch"
                className="fmPill__input"
                checked={beat.enabled}
                onChange={(e) => beat.onEnabled(e.target.checked)}
                aria-label="박자 카운트 켜기"
              />
              <span className="fmPill__track" aria-hidden="true">
                <span className="fmPill__thumb" />
              </span>
            </label>
            <button type="button" className="fmIconBtn" onClick={onClose} aria-label="닫기">
              <IoClose aria-hidden />
            </button>
          </div>
        </header>

        <div className="fmBeatModal__tabs" role="tablist" aria-label="박자 카운트 설정">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`fmBeatModal__tab${tab === key ? " fmBeatModal__tab--on" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
              {key === "sync" && bpm ? <span className="fmBeatModal__tabMeta">{beat.bpmNow ?? bpm}</span> : null}
            </button>
          ))}
        </div>

        <div className={`fmBeatModal__body${beat.enabled ? "" : " fmBeatModal__body--off"}`}>
          {tab === "sync" && beat.canEdit ? (
            <section className="fmBeatModal__group fmFirst">
              <div className="fmSecHead">
                <p className="fmBeatModal__label">
                  {sections.length > 1 ? `템포 구간 ${sec + 1} / ${sections.length}` : "템포 · 박 위치"}
                </p>
                {bpm ? (
                  <button
                    type="button"
                    className="fmSecHead__btn"
                    onClick={() => {
                      const i = beat.onAddSection();
                      if (i != null) setPicked(i);
                    }}
                    title="재생 위치에서 템포 전환"
                  >
                    <IoCutOutline aria-hidden /> 여기서 템포 전환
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
                    aria-label={`구간 ${sec + 1} 지우기`}
                    title="이 구간 지우기"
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
                    aria-label={sections.length > 1 ? `구간 ${sec + 1} BPM` : "BPM"}
                  />
                  <span>BPM</span>
                </label>
                <button type="button" className="fmSecTempo__btn" disabled={!secBpm} onClick={() => beat.onBpm(secBpm / 2, sec)} title="절반">
                  ÷2
                </button>
                <button type="button" className="fmSecTempo__btn" disabled={!secBpm} onClick={() => beat.onBpm(secBpm * 2, sec)} title="두 배">
                  ×2
                </button>
                <span className="fmSecTempo__gap" />
                <button
                  type="button"
                  className="fmSecTempo__btn"
                  disabled={!beat.canAnalyze || beat.analyzing}
                  onClick={() => beat.onAnalyze(sec)}
                  title={sections.length > 1 ? "이 구간 템포를 음원에서 찾기" : "음원에서 템포 찾기"}
                >
                  <IoSparklesOutline aria-hidden /> {beat.analyzing ? "분석 중…" : "자동"}
                </button>
                <button
                  type="button"
                  className={`fmSecTempo__btn${tapOpen ? " fmSecTempo__btn--on" : ""}`}
                  onClick={() => {
                    setTapOpen((open) => !open);
                    setTaps([]);
                  }}
                  aria-expanded={tapOpen}
                  title="박마다 눌러서 템포 찾기"
                >
                  <IoHandLeftOutline aria-hidden /> 수동
                </button>
              </div>
              {tapOpen ? (
                <div className="fmTapFind">
                  <p className="fmTapFind__hint">
                    {beat.playing ? "음악에 맞춰 박마다 눌러요 · 4번부터 BPM이 나와요" : "음악을 틀고 박마다 눌러요 · 4번부터 BPM이 나와요"}
                  </p>
                  <div className="fmTapFind__row">
                    {beat.playing ? (
                      <button type="button" className="fmIconBtn" onClick={beat.onTapStop} aria-label="멈추기">
                        <IoPause aria-hidden />
                      </button>
                    ) : (
                      <button type="button" className="fmIconBtn" onClick={beat.onListen} aria-label="재생">
                        <IoPlay aria-hidden />
                      </button>
                    )}
                    <button type="button" className="fmTapFind__pad" onPointerDown={tap}>
                      {tapResult ? `${tapResult.bpm}` : taps.length ? `${taps.length}` : "탭"}
                      <small>{tapResult ? "BPM" : taps.length ? "번 눌렀어요" : "박마다"}</small>
                    </button>
                  </div>
                  <div className="fmTapFind__row">
                    <button type="button" className="fmBpm__btn" onClick={() => setTaps([])} disabled={!taps.length}>
                      다시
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
                      {tapResult ? `${tapResult.bpm} BPM 적용` : "적용"}
                    </button>
                  </div>
                </div>
              ) : null}
              {beat.message ? <p className="fmAudio__menuHint">{beat.message}</p> : null}
              <div
                ref={trackRef}
                className="fmSecBar"
                role="slider"
                tabIndex={0}
                aria-label="재생 위치"
                aria-valuemin={0}
                aria-valuemax={Math.round(total / 1000)}
                aria-valuenow={Math.round(beat.timeMs / 1000)}
                aria-valuetext={formatClock(beat.timeMs)}
                onPointerDown={(e) => {
                  if (e.button != null && e.button !== 0) return;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  scrubRef.current = true;
                  scrubTo(e);
                }}
                onPointerMove={(e) => scrubRef.current && scrubTo(e)}
                onPointerUp={() => {
                  scrubRef.current = false;
                }}
                onPointerCancel={() => {
                  scrubRef.current = false;
                }}
                onKeyDown={(e) => {
                  const step = e.key === "ArrowRight" ? 5000 : e.key === "ArrowLeft" ? -5000 : 0;
                  if (!step) return;
                  e.preventDefault();
                  beat.onSeek(Math.min(total, Math.max(0, beat.timeMs + step)));
                }}
              >
                {sections.map((s, i) => {
                  const end = sections[i + 1]?.startMs ?? total;
                  return (
                    <div
                      key={s.startMs}
                      className={`fmSecBar__seg${sec === i ? " fmSecBar__seg--on" : ""}${i % 2 ? " fmSecBar__seg--alt" : ""}`}
                      style={{ left: `${(s.startMs / total) * 100}%`, width: `${((end - s.startMs) / total) * 100}%` }}
                      title={`구간 ${i + 1} · ${formatClock(s.startMs)}~${formatClock(end)} · ${s.bpm} BPM`}
                    >
                      {sections.length > 1 ? <b>{i + 1}</b> : null}
                      <span>{s.bpm}</span>
                    </div>
                  );
                })}
                <span
                  className="fmSecBar__head"
                  style={{ left: `${Math.min(100, Math.max(0, (beat.timeMs / total) * 100))}%` }}
                  aria-hidden="true"
                />
              </div>
              <div className="fmSecBar__times" aria-hidden="true">
                <span>{formatClock(beat.timeMs)}</span>
                <span>{formatClock(total)}</span>
              </div>
              {beat.assetId && !beat.synced ? (
                <p className="fmSyncBadge">
                  {beat.rateOff ? "배속 재생 중에는 메트로놈이 조금 어긋날 수 있어요" : "음원을 준비하는 중이에요 · 잠시 뒤 박이 더 정확해져요"}
                </p>
              ) : null}
              {bpm ? null : <p className="fmTapHint">먼저 위에서 BPM을 정해 주세요</p>}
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
                timeMs={beat.timeMs}
                onSeek={beat.onSeek}
              />
              <div className="fmFirst__bar">
                {beat.playing ? (
                  <button type="button" className="fmFirst__play" onClick={beat.onTapStop} aria-label="멈추기" title="멈추기">
                    <IoPause aria-hidden />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="fmFirst__play fmFirst__play--go"
                    onClick={beat.onListen}
                    disabled={!bpm}
                    aria-label="메트로놈과 들어보기"
                    title="메트로놈과 들어보기"
                  >
                    <IoPlay aria-hidden />
                  </button>
                )}
                {bpm ? (
                  <div className="fmFirst__nudge" role="group" aria-label="1박 미세 조정">
                    <button type="button" onClick={() => beat.onNudge(-10, sec)} aria-label="10ms 앞으로" title="10ms 앞으로">
                      <IoRemove aria-hidden />
                    </button>
                    <span title={sections.length > 1 ? `구간 ${sec + 1}의 1박 (곡 전체 기준)` : "1박 (곡 전체 기준)"}>{formatOffset(secOne)}</span>
                    <button type="button" onClick={() => beat.onNudge(10, sec)} aria-label="10ms 뒤로" title="10ms 뒤로">
                      <IoAdd aria-hidden />
                    </button>
                  </div>
                ) : null}
                {bpm ? (
                  <button type="button" className="fmBpm__btn fmFirst__mark" onClick={() => beat.onMarkOne(sec)}>
                    여기를 1박으로
                  </button>
                ) : null}
              </div>
              {bpm ? (
                <p className="fmTapHint fmTapHint--guide">
                  구간마다 1박이 따로예요 · 1박에 재생 위치를 두고 &apos;여기를 1박으로&apos;, 빨간 1박 선을 끌거나 − + 로 맞춰요 · 보라 선을 끌면 구간 시작이 옮겨져요
                </p>
              ) : null}
            </section>
          ) : null}

          {tab === "sync" && !beat.canEdit ? (
            <section className="fmBeatModal__group">
              {beat.canEdit ? null : (
                <p className="fmBpm__readonly">
                  {bpm
                    ? sections.map((s, i) => (i === 0 ? `${s.bpm} BPM` : ` → ${formatClock(s.startMs)}부터 ${s.bpm} BPM`)).join("")
                    : "박자 정보가 없어요"}
                </p>
              )}
            </section>
          ) : null}


          {tab === "display" ? (
            <section className="fmBeatModal__group">
              <p className="fmBeatModal__label">카운트 표시</p>
              <div className="fmSeg" role="radiogroup" aria-label="카운트 표시">
                {BEAT_DISPLAYS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={beat.display === value}
                    className={`fmSeg__btn${beat.display === value ? " fmSeg__btn--on" : ""}`}
                    onClick={() => beat.onDisplay(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="fmBeatModal__row">
                <span>
                  1박마다 무대 테두리 깜빡이기
                  <small>음악 없이 화면만 봐도 1박을 알 수 있어요</small>
                </span>
                <span className={`fmPill${beat.flashOne ? " fmPill--on" : ""}`}>
                  <input
                    type="checkbox"
                    role="switch"
                    className="fmPill__input"
                    checked={beat.flashOne}
                    onChange={(e) => beat.onFlashOne(e.target.checked)}
                  />
                  <span className="fmPill__track" aria-hidden="true">
                    <span className="fmPill__thumb" />
                  </span>
                </span>
              </label>
              {!bpm ? <p className="fmBpm__readonly">템포를 정하면 박 소리를 낼 수 있어요.</p> : null}
              {bpm ? (
                <>
                  <p className="fmBeatModal__label">박 소리</p>
                  <div className="fmSeg" role="radiogroup" aria-label="박 소리">
                    {[
                      ["off", "끔"],
                      ["on", "음악 + 메트로놈"],
                      ["only", "메트로놈만"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={sound === value}
                        className={`fmSeg__btn${sound === value ? " fmSeg__btn--on" : ""}`}
                        onClick={() => {
                          beat.onMetronome(value !== "off");
                          beat.onMusicOff(value === "only");
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="fmBeatModal__label">메트로놈 볼륨</p>
                  <div className={`fmVolume${sound === "off" ? " fmVolume--dim" : ""}`}>
                    <button
                      type="button"
                      className="fmIconBtn fmVolume__mute"
                      onClick={() => beat.onClickVolume(beat.clickVolume > 0 ? 0 : 0.7)}
                      aria-label={beat.clickVolume > 0 ? "메트로놈 음소거" : "메트로놈 소리 켜기"}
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
                      aria-label="메트로놈 볼륨"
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
