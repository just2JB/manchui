import React, { useRef } from "react";
import { useTicker } from "../playback/useTicker";
import { formatClock } from "./clock";
import { t } from "../model/i18n";

const KEY_STEP_MS = 5000;

/** 막대 위 지금 자리 (0.1% 씩) */
const Head = ({ time, totalMs }) => {
  const at = useTicker(time, (t) => Math.min(1000, Math.max(0, Math.round((t / totalMs) * 1000))) / 10);
  return <span className="fmSecBar__head" style={{ left: `${at}%` }} aria-hidden="true" />;
};

/**
 * 템포 구간 막대 = 재생바: 누르거나 끌어 재생 위치를 옮긴다.
 * sections: [{ startMs, bpm }] · picked: 고치고 있는 구간 번호 · totalMs: 막대 전체 길이
 */
const SectionBar = ({ time, sections, picked, totalMs, onSeek }) => {
  const trackRef = useRef(null);
  const scrubRef = useRef(false);
  const nowMs = useTicker(time, (t) => Math.floor(Math.max(0, t) / 1000)) * 1000;

  const scrubTo = (e) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    onSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * totalMs);
  };
  const stop = () => {
    scrubRef.current = false;
  };

  return (
    <>
      <div
        ref={trackRef}
        className="fmSecBar"
        role="slider"
        tabIndex={0}
        aria-label={t("재생 위치")}
        aria-valuemin={0}
        aria-valuemax={Math.round(totalMs / 1000)}
        aria-valuenow={nowMs / 1000}
        aria-valuetext={formatClock(nowMs)}
        onPointerDown={(e) => {
          if (e.button != null && e.button !== 0) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          scrubRef.current = true;
          scrubTo(e);
        }}
        onPointerMove={(e) => scrubRef.current && scrubTo(e)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" ? KEY_STEP_MS : e.key === "ArrowLeft" ? -KEY_STEP_MS : 0;
          if (!step) return;
          e.preventDefault();
          onSeek(Math.min(totalMs, Math.max(0, time.get() + step)));
        }}
      >
        {sections.map((s, i) => {
          const end = sections[i + 1]?.startMs ?? totalMs;
          return (
            <div
              key={s.startMs}
              className={`fmSecBar__seg${picked === i ? " fmSecBar__seg--on" : ""}${i % 2 ? " fmSecBar__seg--alt" : ""}`}
              style={{ left: `${(s.startMs / totalMs) * 100}%`, width: `${((end - s.startMs) / totalMs) * 100}%` }}
              title={t("구간 {n} · {from}~{to} · {bpm} BPM", { n: i + 1, from: formatClock(s.startMs), to: formatClock(end), bpm: s.bpm })}
            >
              {sections.length > 1 ? <b>{i + 1}</b> : null}
              <span>{s.bpm}</span>
            </div>
          );
        })}
        <Head time={time} totalMs={totalMs} />
      </div>
      <div className="fmSecBar__times" aria-hidden="true">
        <span>{formatClock(nowMs)}</span>
        <span>{formatClock(totalMs)}</span>
      </div>
    </>
  );
};

export default SectionBar;
