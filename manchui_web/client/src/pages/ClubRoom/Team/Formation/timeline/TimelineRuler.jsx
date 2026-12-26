import React, { memo } from "react";
import { formatTime, gridCount, gridIndexAt, gridTime } from "../model/formationModel";
import { t } from "../model/i18n";

const TICK_STEPS_SEC = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
/** 박자 눈금 사이가 이보다 좁으면 숨긴다 (px) */
const BEAT_GAP_PX = 6;

/** 시간 눈금. 확대 정도에 맞춰 간격을 고른다 (작은 눈금 8px, 시간 글자 56px 이상 띄우기) */
const TimeTicks = memo(({ lengthMs, pxPerMs }) => {
  const pxPerSec = 1000 * pxPerMs;
  const minorSec = TICK_STEPS_SEC.find((s) => s * pxPerSec >= 8) ?? 60;
  const labelSec =
    TICK_STEPS_SEC.find((s) => s * pxPerSec >= 56 && Number.isInteger(Math.round((s / minorSec) * 1e6) / 1e6)) ?? 300;
  const labelMs = Math.round(labelSec * 1000);
  const count = Math.floor(lengthMs / (minorSec * 1000)) + 1;
  return Array.from({ length: count }, (_, i) => {
    const ms = Math.round(i * minorSec * 1000);
    const major = ms % labelMs === 0;
    return (
      <span key={ms} className={`fmTl__tick${major ? " fmTl__tick--major" : ""}`} style={{ left: ms * pxPerMs }}>
        {major ? formatTime(ms).replace(/\.0$/, "") : null}
      </span>
    );
  });
});
TimeTicks.displayName = "TimeTicks";

/** 박자 눈금: 1박(8카운트 시작) 길게, 5박 짧게. 빽빽하면 5박부터 숨긴다 */
const BeatTicks = memo(({ grid, lengthMs, pxPerMs }) => {
  const beatPx = Math.min(...grid.map((s) => s.len)) * pxPerMs;
  const shown = [1, 5].filter((beat) => (beat === 5 ? 4 : 8) * beatPx >= BEAT_GAP_PX);
  if (shown.length === 0) return null;
  const ticks = [];
  for (let i = Math.max(0, gridIndexAt(0, grid)); ticks.length < 5000; i += 1) {
    const ms = gridTime(i, grid);
    if (ms > lengthMs) break;
    const { beat } = gridCount(i, grid);
    if (ms < 0 || !shown.includes(beat)) continue;
    ticks.push(<span key={i} className={`fmTl__beat${beat === 1 ? " fmTl__beat--one" : ""}`} style={{ left: ms * pxPerMs }} />);
  }
  return ticks;
});
BeatTicks.displayName = "BeatTicks";

/**
 * 카드 위 눈금 줄: 시간 · 박자 눈금, 반복 구간, 템포 구간 마커.
 * tempoMarks: 템포가 바뀌는 곳 [{ atMs, bpm }] (누르면 그리로)
 */
const TimelineRuler = ({ lengthMs, pxPerMs, loop, beatGrid, tempoMarks, onScrub }) => {
  const looped = loop.start != null && loop.end != null;
  return (
    <div className="fmTl__ruler" style={{ width: lengthMs * pxPerMs }}>
      {loop.start != null || loop.end != null ? (
        <div
          className={`fmTl__loop${loop.on ? " fmTl__loop--on" : ""}`}
          style={{
            left: (loop.start ?? loop.end) * pxPerMs,
            width: looped ? Math.max(2, (loop.end - loop.start) * pxPerMs) : 2,
          }}
          aria-hidden="true"
        />
      ) : null}
      <TimeTicks lengthMs={lengthMs} pxPerMs={pxPerMs} />
      {beatGrid ? <BeatTicks grid={beatGrid} lengthMs={lengthMs} pxPerMs={pxPerMs} /> : null}
      {tempoMarks?.map((mark, i) => (
        <button
          key={mark.atMs}
          type="button"
          className="fmTl__tempo"
          style={{ left: mark.atMs * pxPerMs }}
          onClick={() => onScrub(mark.atMs)}
          title={t("구간 {n} · {bpm} BPM (여기로 이동)", { n: i + 2, bpm: mark.bpm })}
          aria-label={t("템포 구간 {n}, {bpm} BPM 으로 이동", { n: i + 2, bpm: mark.bpm })}
        >
          {mark.bpm}
        </button>
      ))}
    </div>
  );
};

export default memo(TimelineRuler);
