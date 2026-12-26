import React, { memo, useState } from "react";
import { distanceMarks, gridXs, gridYs, stageOutline } from "../model/formationModel";
import { AUDIENCE_GAP, PAD } from "./stageLayout";
import { t } from "../model/i18n";

/**
 * 무대 바닥: 무대 모양 · 격자 · 거리 숫자 · 관객 표시. 사람이 움직이는 동안에는 바뀌지 않아 따로 그려 둔다.
 * layout: stageLayout() 이 준 것 (같은 무대면 같은 객체여야 다시 그리지 않는다)
 */
const StageFloor = ({ stage, layout }) => {
  const { shape, toView, rectView, flipped, mirrored } = layout;
  const { bounds, thrust, floor } = shape;
  const { width, depth } = stage;
  // 거리 숫자: 올리면(호버) 그 선을 강조, 누르면 고정 { axis: "x" | "y", at }
  const [hovered, setHovered] = useState(null);
  const [pinned, setPinned] = useState(null);
  const shown = pinned ?? hovered;

  // 격자는 본무대에만 (무대 설정의 한 칸, 가운데 · 앞 가장자리에서 시작). 돌출 무대도 본무대와 같은 칸에 맞춘다
  const lines = [
    ...gridXs(stage, 0, width).map((x) => [`gx${x}`, { x, y: 0 }, { x, y: depth }]),
    ...gridYs(stage, 0, depth).map((y) => [`gy${y}`, { x: 0, y }, { x: width, y }]),
  ];
  if (thrust) {
    const { x: left, width: w, depth: d } = thrust;
    lines.push(
      ...gridXs(stage, left, left + w).map((x) => [`tx${x}`, { x, y: depth }, { x, y: depth + d }]),
      ...gridYs(stage, depth, depth + d).map((y) => [`ty${y}`, { x: left, y }, { x: left + w, y }]),
    );
  }
  // 무대 바닥: 본무대 + 돌출 무대를 한 덩어리로 (사이에 선이 안 생기게)
  const outline = stageOutline(shape)
    .map(toView)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
  const front = floor ? rectView(floor.x0, floor.y0, floor.x1 - floor.x0, floor.y1 - floor.y0) : null;
  const label = floorLabel(stage, layout);
  const centerA = toView({ x: width / 2, y: 0 });
  const centerB = toView({ x: width / 2, y: depth });

  // 거리 표기 (본무대 가장자리에 붙여서, 무대 아래 공간은 무시)
  //  세로선: 무대 앞에 센터 0 에서 2칸마다 · 가로선: 무대 왼쪽에 앞에서부터 2칸마다
  // 돌출 무대에 걸리는 숫자는 돌출 무대 끝에 붙이고, 강조선도 거기까지
  const frontAt = (x) =>
    thrust && x >= thrust.x - 1e-6 && x <= thrust.x + thrust.width + 1e-6 ? depth + thrust.depth : depth;
  const marks = distanceMarks(stage);
  const distances = [
    ...marks.xs.map(({ x, label: text, key }) => {
      const y = frontAt(x);
      return { key: `dx${key}`, axis: "x", at: x, text, from: { x, y }, to: { x, y: y + 0.1 }, textAt: { x, y: y + 0.26 } };
    }),
    ...marks.ys.map(({ y, label: text }) => ({
      key: `dy${text}`,
      axis: "y",
      at: y,
      text,
      from: { x: 0, y },
      to: { x: -0.1, y },
      textAt: { x: -0.26, y },
    })),
  ];
  // 강조한 거리의 선: 본무대를 가로지른다
  const guide = !shown
    ? null
    : shown.axis === "x"
      ? [toView({ x: shown.at, y: 0 }), toView({ x: shown.at, y: frontAt(shown.at) })]
      : [toView({ x: 0, y: shown.at }), toView({ x: width, y: shown.at })];

  return (
    <>
      {front ? (
        <g pointerEvents="none">
          <rect x={front.x} y={front.y} width={front.w} height={front.h} className="fmStage__front" />
          {label ? (
            <text
              x={label.x}
              y={label.y}
              className="fmStage__frontLabel"
              textAnchor="middle"
              dominantBaseline="central"
              transform={label.vertical ? `rotate(-90 ${label.x} ${label.y})` : undefined}
            >
              {t("무대 아래")}
            </text>
          ) : null}
        </g>
      ) : null}
      <polygon points={outline} className="fmStage__floor" pointerEvents="none" />
      {guide ? (
        <line x1={guide[0].x} y1={guide[0].y} x2={guide[1].x} y2={guide[1].y} className="fmStage__distLine" pointerEvents="none" />
      ) : null}
      <g>
        {distances.map(({ key, axis, at, text, from, to, textAt }) => {
          const a = toView(from);
          const b = toView(to);
          const t = toView(textAt);
          const on = shown?.axis === axis && shown.at === at;
          const held = pinned?.axis === axis && pinned.at === at;
          return (
            <g
              key={key}
              className={`fmStage__dist${on ? " fmStage__dist--on" : ""}${held ? " fmStage__dist--pinned" : ""}`}
              aria-pressed={held}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHovered({ axis, at })}
              onPointerLeave={() => setHovered(null)}
              onPointerDown={(e) => {
                e.stopPropagation();
                setPinned(held ? null : { axis, at });
              }}
            >
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              <circle cx={t.x} cy={t.y} r={0.2} className="fmStage__distHit" />
              <text x={t.x} y={t.y}>
                {text}
              </text>
            </g>
          );
        })}
      </g>
      <g pointerEvents="none">
        {lines.map(([key, from, to]) => {
          const a = toView(from);
          const b = toView(to);
          return <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="fmStage__grid" />;
        })}
        <line x1={centerA.x} y1={centerA.y} x2={centerB.x} y2={centerB.y} className="fmStage__center" />
        <text
          x={centerA.x}
          y={flipped ? bounds.y0 - AUDIENCE_GAP * 0.62 : bounds.y1 + AUDIENCE_GAP * 0.62}
          className="fmStage__audience"
        >
          {t("관객")}
        </text>
        <text x={bounds.x0} y={flipped ? bounds.y1 + PAD * 0.65 : bounds.y0 - PAD * 0.35} className="fmStage__size">
          {[
            t("{width} × {depth}칸", { width, depth }),
            thrust && t("돌출 {width}×{depth}칸", { width: thrust.width, depth: thrust.depth }),
            mirrored && t("좌우 반전#상태"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </text>
      </g>
    </>
  );
};

/** "무대 아래" 글씨 자리: 가장 넓은 쪽 바닥 띠 가운데. 좁으면 적지 않는다 */
function floorLabel({ width, depth }, { shape, toView }) {
  if (!shape.floor) return null;
  const { front, back, left, right, thrust, floor } = shape;
  // 돌출 무대가 앞쪽 가운데를 가리면 앞쪽 글씨는 왼쪽 빈 곳으로 비킨다
  const frontX = thrust ? (floor.x0 + thrust.x) / 2 : width / 2;
  const [band] = [
    { size: front, p: { x: frontX, y: depth + front / 2 } },
    { size: back, p: { x: width / 2, y: -back / 2 } },
    { size: left, p: { x: -left / 2, y: depth / 2 }, vertical: true },
    { size: right, p: { x: width + right / 2, y: depth / 2 }, vertical: true },
  ].sort((a, b) => b.size - a.size);
  return band.size < 0.6 ? null : { ...toView(band.p), vertical: band.vertical };
}

export default memo(StageFloor);
