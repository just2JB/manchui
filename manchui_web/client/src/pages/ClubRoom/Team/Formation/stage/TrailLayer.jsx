import React, { memo } from "react";
import { DANCER_RADIUS, curveAnchors, isTwoPointCurve } from "../model/formationModel";
import { arrowHead, curveGeometry, isShortPath, viewControls } from "./geometry";
import { useSlowStageFrame } from "./useStageFrame";
import { t } from "../model/i18n";

/** 이동 중 지나온 동선을 지우는 간격 (ms). 덜 지운 끝은 점에 가려 보이지 않는다 */
const TRAIL_MS = 40;

/**
 * 이전 대형(ghost → 지금) · 다음 대형(지금 → next)의 자리와 동선.
 * nextFrom: 이동 중이면 출발 자리 (지나온 앞부분은 지운다)
 * onBend(event, handle): 동선 위 원을 눌렀을 때. 없으면 원을 달지 않는다
 */
const TrailLayer = ({
  dancers,
  frames,
  layout,
  selectedIds,
  ghost = null,
  curves = null,
  next = null,
  nextFrom = null,
  nextCurves = null,
  onBend = null,
}) => {
  const { positions, passed } = useSlowStageFrame(frames, TRAIL_MS);
  const { toView, center } = layout;
  const now = (id) => positions[id] ?? center;

  const trail = (which, dancer, from, to, bends) => {
    const bend = bends?.[dancer.id] ?? null;
    return { ...dancer, which, from, to, bend, selected: selectedIds.has(dancer.id) };
  };
  const before = ghost
    ? dancers.flatMap((d) => (ghost[d.id] ? [trail("prev", d, ghost[d.id], now(d.id), curves)] : []))
    : [];
  const after = next
    ? dancers.flatMap((d) => (next[d.id] ? [trail("next", d, nextFrom?.[d.id] ?? now(d.id), next[d.id], nextCurves)] : []))
    : [];
  const paths = onBend ? [...before, ...after].filter(({ from, to }) => !isShortPath(from, to)) : [];
  const clear = clearestPath(paths, Object.values(positions));
  const drawn = ({ from, to, bend }, start) =>
    curveGeometry(toView(from), toView(to), viewControls(toView, from, to, bend), start);

  return (
    <>
      <g pointerEvents="none">
        {/* 다음 대형: 옅게 채운 점 + 동글동글한 점선 (이전 대형은 점선 테두리) */}
        {after.map((t) => {
          const g = drawn(t, nextFrom ? passed : 0);
          const to = toView(t.to);
          return (
            <g
              key={`next-${t.id}`}
              className={`fmStage__next${t.selected ? " fmStage__next--selected" : ""}`}
              style={{ color: t.color }}
            >
              {g ? <path d={g.back} className="fmStage__nextPath" /> : null}
              {g ? <polygon points={arrowHead(g.tail, 0.13)} className="fmStage__arrowHead" /> : null}
              <circle cx={to.x} cy={to.y} r={DANCER_RADIUS * 0.75} className="fmStage__nextGhost" />
            </g>
          );
        })}
        {before.map((t) => {
          const g = drawn(t);
          const from = toView(t.from);
          return (
            <g
              key={t.id}
              className={t.selected ? "fmStage__move fmStage__move--selected" : "fmStage__move"}
              style={{ color: t.color }}
            >
              {g ? <path d={g.d} className="fmStage__path" /> : null}
              {g && t.selected ? <polygon points={arrowHead(g.tail)} className="fmStage__arrowHead" /> : null}
              <circle cx={from.x} cy={from.y} r={DANCER_RADIUS * 0.75} className="fmStage__ghost" />
            </g>
          );
        })}
      </g>
      {onBend ? (
        <g>
          {paths.map((t) => (
            <BendHandles key={`${t.which}-${t.id}`} trail={t} toView={toView} onBend={onBend} spot={t === clear ? "bend" : undefined} />
          ))}
        </g>
      ) : null}
    </>
  );
};

/** 도우미가 가리킬 길: 휘는 점이 사람과 가장 떨어져 있는 것 */
function clearestPath(paths, people) {
  const gapOf = ({ from, to, bend }) => {
    const [at] = curveAnchors(from, to, bend);
    return Math.min(...people.map(({ x, y }) => Math.hypot(at.x - x, at.y - y)));
  };
  return paths.reduce((best, path) => (best && gapOf(best) >= gapOf(path) ? best : path), null);
}

/** 동선 위 원: 끌면 휘고, 꾹 누르면 점 1개 → 점 2개 → 곧게. spot: 도우미가 찾는 이름 */
const BendHandles = ({ trail, toView, onBend, spot }) => {
  const { which, id, from, to, bend, color } = trail;
  const two = isTwoPointCurve(bend);
  return curveAnchors(from, to, bend).map((point, slot) => {
    const at = toView(point);
    return (
      <g
        key={slot}
        className={`fmStage__bend${bend ? " fmStage__bend--curved" : ""}`}
        style={{ color }}
        onPointerDown={(e) => onBend(e, { which, id, slot, bend, a: from, b: to })}
      >
        <circle cx={at.x} cy={at.y} r={0.22} className="fmStage__bendHit" data-spot={slot === 0 ? spot : undefined} />
        <circle cx={at.x} cy={at.y} r={0.075} className="fmStage__bendDot" />
        <title>{two ? t("끌어서 동선 휘기 · 꾹 누르면 곧게") : t("끌어서 동선 휘기 · 꾹 누르면 점 2개로")}</title>
      </g>
    );
  });
};

export default memo(TrailLayer);
