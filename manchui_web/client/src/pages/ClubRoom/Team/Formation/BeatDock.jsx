import React from "react";
import { IoPulseOutline } from "react-icons/io5";

const BEATS = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * 무대 오른쪽 위: 박자 카운트 버튼(켜짐 상태 표시) + 켜져 있으면 지금 카운트.
 * now: { eight, beat } | null · marked: 메트로놈·음악 끄기 중 하나라도 켜져 있음
 * variant: dots(점 + 숫자) · big(큰 숫자) · small(숫자만 작게) · off(숨김)
 */
const BeatDock = ({ now, enabled, bpm, marked, onOpen, variant = "dots" }) => (
  <div className={`fmBeatDock fmBeatDock--${variant}`}>
    {now && variant !== "off" ? (
      <div className="fmBeat" aria-label={`${now.eight}번째 8카운트 ${now.beat}박`}>
        <span className="fmBeat__eight">{now.eight}</span>
        <span className="fmBeat__dots" aria-hidden="true">
          {BEATS.map((n) => (
            <i
              key={n}
              className={
                n === now.beat ? "fmBeat__dot fmBeat__dot--on" : n < now.beat ? "fmBeat__dot fmBeat__dot--past" : "fmBeat__dot"
              }
            />
          ))}
        </span>
        <span className="fmBeat__num">{now.beat}</span>
      </div>
    ) : null}
    <button
      type="button"
      className={`fmBeatDock__btn${enabled ? " fmBeatDock__btn--on" : ""}`}
      onClick={onOpen}
      aria-label={`박자 카운트 ${enabled ? "켜짐" : "꺼짐"} · 설정`}
      title={enabled && bpm ? `박자 카운트 · ${bpm} BPM` : "박자 카운트"}
    >
      <IoPulseOutline aria-hidden />
      {marked && bpm ? <span className="fmBeatDock__dot" aria-hidden="true" /> : null}
    </button>
  </div>
);

export default BeatDock;
