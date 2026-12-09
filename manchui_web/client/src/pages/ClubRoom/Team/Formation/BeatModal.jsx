import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  IoAdd,
  IoChevronBack,
  IoChevronForward,
  IoClose,
  IoPause,
  IoPlay,
  IoRemove,
  IoVolumeMediumOutline,
  IoVolumeMuteOutline,
} from "react-icons/io5";
import { BPM_MAX, BPM_MIN } from "./formationModel";

const TUTORIAL_STORAGE_KEY = "manchui.formation.tapTutorialSeen";

/** 첫 박 위치 표시: 1234 → "1.23s" */
function formatOffset(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

function readSeen() {
  try {
    return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSeen() {
  try {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "1");
  } catch {
    // 저장 못 해도 이번엔 닫힌다
  }
}

/** 첫 박 맞추기 튜토리얼 */
const TUTORIAL = [
  {
    title: "1. 음악을 들으며 '하나'를 찾아요",
    body: "맞추기 시작을 누르면 지금 위치부터 음악이 나와요. 안무를 셀 때 '하나'가 되는 박을 기다리세요.",
    demo: "listen",
  },
  {
    title: "2. 하나부터 박마다 크게 누르기",
    body: "'하나'에서 큰 버튼을 누르고, 그다음 박마다 계속 눌러요. 4번 이상 누르면 자동으로 맞춰져요. PC는 T 키도 돼요.",
    demo: "tap",
  },
  {
    title: "3. 카운트로 확인",
    body: "누르는 동안 위에 '몇 번째 8 · 몇 박'이 떠요. 하나가 어긋나 보이면 아래 ‹ › 로 한 박씩 옮기세요.",
    demo: "check",
  },
];

const TutorialDemo = ({ kind }) => (
  <div className={`fmTapTut__demo fmTapTut__demo--${kind}`} aria-hidden="true">
    {kind === "check" ? (
      <span className="fmTapTut__count">
        1<small>·</small>1
      </span>
    ) : (
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => <i key={n} className={n === 1 ? "fmTapTut__beat fmTapTut__beat--one" : "fmTapTut__beat"} />)
    )}
  </div>
);

const Tutorial = ({ onDone }) => {
  const [step, setStep] = useState(0);
  const item = TUTORIAL[step];
  const last = step === TUTORIAL.length - 1;
  return (
    <div className="fmTapTut" role="group" aria-label="첫 박 맞추기 방법">
      <TutorialDemo kind={item.demo} />
      <p className="fmTapTut__title">{item.title}</p>
      <p className="fmTapTut__body">{item.body}</p>
      <div className="fmTapTut__foot">
        <span className="fmTapTut__dots" aria-hidden="true">
          {TUTORIAL.map((_, i) => (
            <i key={i} className={i === step ? "fmTapTut__dot fmTapTut__dot--on" : "fmTapTut__dot"} />
          ))}
        </span>
        <button type="button" className="fmBpm__link" onClick={onDone}>
          건너뛰기
        </button>
        <button type="button" className="fmBpm__btn fmTapTut__next" onClick={() => (last ? onDone() : setStep(step + 1))}>
          {last ? "시작하기" : "다음"}
        </button>
      </div>
    </div>
  );
};

/**
 * 박자 카운트 설정 모달 (부가기능). 탭: 템포 · 첫 박 · 소리
 * beat: { enabled, onEnabled, bpm, offsetMs, canEdit, metronome, onMetronome, musicOff, onMusicOff,
 *         clickVolume, onClickVolume, onBpm, onMarkOne, onNudge, onShift, onTap, tapCount, playing,
 *         onTapStart, onTapStop, now: {eight, beat}|null, onAnalyze, analyzing, canAnalyze, message }
 */
const BeatModal = ({ beat, onClose }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const bpm = beat.bpm;
  const sound = beat.musicOff ? "only" : beat.metronome ? "on" : "off";
  const tabs = [
    ["tempo", "템포"],
    ...(beat.canEdit ? [["first", "첫 박"]] : []),
    ["sound", "소리"],
  ];
  const [tab, setTab] = useState(() => (!bpm || !beat.canEdit ? "tempo" : "first"));
  const [showTutorial, setShowTutorial] = useState(() => !readSeen());
  const [pulse, setPulse] = useState(0);

  const finishTutorial = () => {
    writeSeen();
    setShowTutorial(false);
  };
  const tap = (e) => {
    e.preventDefault();
    beat.onTap();
    setPulse((n) => n + 1);
  };

  const tapHint = !beat.playing
    ? "맞추기 시작을 누르면 음악이 나와요"
    : beat.tapCount === 0
      ? "'하나'에서 누르고, 박마다 계속 눌러요"
      : !bpm && beat.tapCount < 4
        ? `좋아요, ${4 - beat.tapCount}번 더`
        : "맞췄어요 · 계속 누르면 더 정확해져요";

  return createPortal(
    <div className="fmPreset fmBeatModal" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fmPreset__dialog fmBeatModal__dialog" role="dialog" aria-modal="true" aria-label="박자 카운트">
        <header className="fmPreset__head">
          <h2>박자 카운트</h2>
          <div className="fmBeatModal__headRight">
            <label className={`fmPill${beat.enabled ? " fmPill--on" : ""}`}>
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
              {key === "tempo" && bpm ? <span className="fmBeatModal__tabMeta">{bpm}</span> : null}
            </button>
          ))}
        </div>

        <div className={`fmBeatModal__body${beat.enabled ? "" : " fmBeatModal__body--off"}`}>
          {tab === "tempo" ? (
            <section className="fmBeatModal__group">
              {beat.canEdit ? (
                <>
                  <div className="fmTempo">
                    <label className="fmTempo__field">
                      <input
                        key={bpm ?? "none"}
                        type="number"
                        inputMode="decimal"
                        className="fmTempo__input"
                        min={BPM_MIN}
                        max={BPM_MAX}
                        step="0.1"
                        defaultValue={bpm ?? ""}
                        placeholder="—"
                        onBlur={(e) => beat.onBpm(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        aria-label="BPM"
                      />
                      <span>BPM</span>
                    </label>
                    <div className="fmBpm__group">
                      <button type="button" className="fmBpm__btn" disabled={!bpm} onClick={() => beat.onBpm(bpm / 2)} title="절반">
                        ÷2
                      </button>
                      <button type="button" className="fmBpm__btn" disabled={!bpm} onClick={() => beat.onBpm(bpm * 2)} title="두 배">
                        ×2
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="fmBpm__btn fmBeatModal__wide"
                    disabled={!beat.canAnalyze || beat.analyzing}
                    onClick={beat.onAnalyze}
                  >
                    {beat.analyzing ? "음원 분석 중…" : "음원에서 자동으로 찾기"}
                  </button>
                  <p className="fmBeatModal__note">
                    템포를 모르면 '첫 박' 탭에서 박마다 눌러도 함께 잡혀요.
                  </p>
                </>
              ) : (
                <p className="fmBpm__readonly">{bpm ? `${bpm} BPM` : "박자 정보가 없어요"}</p>
              )}
              {beat.message ? <p className="fmAudio__menuHint">{beat.message}</p> : null}
            </section>
          ) : null}

          {tab === "first" && beat.canEdit ? (
            showTutorial ? (
              <Tutorial onDone={finishTutorial} />
            ) : (
              <section className="fmBeatModal__group">
                <div className="fmTapNow" aria-live="polite">
                  {beat.now ? (
                    <>
                      <span className="fmTapNow__eight">{beat.now.eight}번째 8</span>
                      <strong className={beat.now.beat === 1 ? "fmTapNow__beat fmTapNow__beat--one" : "fmTapNow__beat"}>
                        {beat.now.beat}
                      </strong>
                    </>
                  ) : (
                    <span className="fmTapNow__eight">{bpm ? "첫 박 전" : "아직 박자가 없어요"}</span>
                  )}
                </div>

                <button
                  key={pulse}
                  type="button"
                  className={`fmTapPad${beat.playing ? " fmTapPad--live" : ""}${pulse ? " fmTapPad--hit" : ""}`}
                  disabled={!beat.playing}
                  onPointerDown={tap}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") tap(e);
                  }}
                >
                  <span className="fmTapPad__label">{beat.playing ? "탭" : "탭 버튼"}</span>
                  <span className="fmTapPad__count">{beat.tapCount > 0 ? `${beat.tapCount}번` : ""}</span>
                </button>
                <p className="fmTapHint">{tapHint}</p>

                <div className="fmTapCtl">
                  {beat.playing ? (
                    <button type="button" className="fmBpm__btn fmBeatModal__wide" onClick={beat.onTapStop}>
                      <IoPause aria-hidden /> 멈추기
                    </button>
                  ) : (
                    <button type="button" className="fmBpm__btn fmBeatModal__wide fmTapCtl__start" onClick={beat.onTapStart}>
                      <IoPlay aria-hidden /> 맞추기 시작
                    </button>
                  )}
                </div>

                {bpm ? (
                  <div className="fmBpm fmBpm__fine">
                    <span className="fmBpm__label">미세 조정</span>
                    <div className="fmBpm__group">
                      <button type="button" className="fmBpm__btn" onClick={() => beat.onShift(-1)} aria-label="1박을 한 박 앞으로" title="한 박 앞으로">
                        <IoChevronBack aria-hidden />
                      </button>
                      <button type="button" className="fmBpm__btn" onClick={() => beat.onShift(1)} aria-label="1박을 한 박 뒤로" title="한 박 뒤로">
                        <IoChevronForward aria-hidden />
                      </button>
                    </div>
                    <div className="fmBpm__group">
                      <button type="button" className="fmBpm__btn" onClick={() => beat.onNudge(-10)} aria-label="10ms 앞으로" title="10ms 앞으로">
                        <IoRemove aria-hidden />
                      </button>
                      <span className="fmBpm__offset">{formatOffset(beat.offsetMs)}</span>
                      <button type="button" className="fmBpm__btn" onClick={() => beat.onNudge(10)} aria-label="10ms 뒤로" title="10ms 뒤로">
                        <IoAdd aria-hidden />
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="fmTapLinks">
                  <button type="button" className="fmBpm__link" onClick={() => setShowTutorial(true)}>
                    방법 다시 보기
                  </button>
                  {bpm ? (
                    <button type="button" className="fmBpm__link" onClick={beat.onMarkOne}>
                      지금 위치를 1박으로
                    </button>
                  ) : null}
                </div>
              </section>
            )
          ) : null}

          {tab === "sound" ? (
            <section className="fmBeatModal__group">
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
