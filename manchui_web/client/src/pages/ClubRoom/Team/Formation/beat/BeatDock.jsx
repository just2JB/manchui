import React from "react";
import { IoPulseOutline } from "react-icons/io5";
import { t } from "../model/i18n";

const BEATS = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * 무대 오른쪽 위: 박자 카운트 버튼(켜짐 상태 표시) + 켜져 있으면 지금 카운트.
 * beat · eight: 지금 박 · 몇 번째 8카운트 (없으면 null) · marked: 메트로놈·음악 끄기 중 하나라도 켜져 있음
 * variant: dots(점 + 숫자) · big(큰 숫자) · small(숫자만 작게) · off(숨김)
 */
const BeatDock = ({ beat, eight, enabled, bpm, marked, onOpen, variant = "dots" }) => (
  <div className={`fmBeatDock fmBeatDock--${variant}`}>
    {beat != null && variant !== "off" ? (
      <div className="fmBeat" aria-label={eight ? t("{n}번째 8카운트 {beat}박", { n: eight, beat }) : t("{n}박", { n: beat })}>
        <span className="fmBeat__eight">{eight}</span>
        <span className="fmBeat__dots" aria-hidden="true">
          {BEATS.map((n) => (
            <i
              key={n}
              className={n === beat ? "fmBeat__dot fmBeat__dot--on" : n < beat ? "fmBeat__dot fmBeat__dot--past" : "fmBeat__dot"}
            />
          ))}
        </span>
        <span className="fmBeat__num">{beat}</span>
      </div>
    ) : null}
    <button
      type="button"
      data-spot="beat"
      className={`fmBeatDock__btn${enabled ? " fmBeatDock__btn--on" : ""}`}
      onClick={onOpen}
      aria-label={enabled ? t("박자 카운트 켜짐 · 설정") : t("박자 카운트 꺼짐 · 설정")}
      title={enabled && bpm ? t("박자 카운트 · {bpm} BPM", { bpm }) : t("박자 카운트")}
    >
      <IoPulseOutline aria-hidden />
      {marked && bpm ? <span className="fmBeatDock__dot" aria-hidden="true" /> : null}
    </button>
  </div>
);

export default BeatDock;
