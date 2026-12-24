import React from "react";
import { markObject } from "../model/formationModel";

const S = 0.17;

/** 사물을 위에서 본 모양 (실제 크기, m). fit 이 있으면 그 크기 안에 들어가게 줄인다 (버튼 아이콘) */
const ObjectGlyph = ({ obj, color, fit = 0, strokeWidth = 0.045 }) => {
  const k = fit ? fit / Math.max(obj.w, obj.d) : 1;
  const w = obj.w * k;
  const d = obj.d * k;
  const sw = fit ? strokeWidth : 0.04;
  const fill = fit ? "none" : color;
  if (obj.round) {
    return <circle r={w / 2} fill={fill} fillOpacity={0.3} stroke={color} strokeWidth={sw} />;
  }
  return (
    <>
      <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={fit ? 0.04 : 0.03} fill={obj.steps ? "none" : fill} fillOpacity={0.3} stroke={color} strokeWidth={sw} />
      {obj.steps
        ? Array.from({ length: obj.steps }, (_, i) => {
            // 뒤(위쪽)로 갈수록 높은 칸: 더 진하게
            const y = -d / 2 + (d * i) / obj.steps;
            const k = (obj.steps - i) / obj.steps;
            return (
              <React.Fragment key={i}>
                {fit ? null : <rect x={-w / 2} y={y} width={w} height={d / obj.steps} fill={color} fillOpacity={0.45 * k} />}
                {i > 0 ? <line x1={-w / 2} y1={y} x2={w / 2} y2={y} stroke={color} strokeWidth={sw * 0.8} /> : null}
              </React.Fragment>
            );
          })
        : null}
      {obj.value === "cube" && !fit ? (
        <>
          <line x1={-w / 2} y1={-d / 2} x2={w / 2} y2={d / 2} stroke={color} strokeWidth={sw * 0.6} strokeOpacity={0.6} />
          <line x1={-w / 2} y1={d / 2} x2={w / 2} y2={-d / 2} stroke={color} strokeWidth={sw * 0.6} strokeOpacity={0.6} />
        </>
      ) : null}
    </>
  );
};

/** 마킹 모양 (가운데가 0,0 인 무대 단위 그림). 무대와 버튼 아이콘에 같이 쓴다. 사물은 size 배율 */
export const MarkGlyph = ({ shape, color, size = 1, strokeWidth = 0.045, fit = 0 }) => {
  const obj = markObject({ shape, size });
  if (obj) return <ObjectGlyph obj={obj} color={color} fit={fit} strokeWidth={strokeWidth} />;
  const line = (x1, y1, x2, y2) => (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={strokeWidth} strokeLinecap="square" />
  );
  if (shape === "dot") return <circle r={0.07} fill={color} />;
  if (shape === "x")
    return (
      <>
        {line(-S, -S, S, S)}
        {line(-S, S, S, -S)}
      </>
    );
  if (shape === "plus")
    return (
      <>
        {line(-S, 0, S, 0)}
        {line(0, -S, 0, S)}
      </>
    );
  if (shape === "line") return line(-S * 1.4, 0, S * 1.4, 0);
  // T자: 가로 막대가 무대 뒤쪽
  return (
    <>
      {line(-S, -S, S, -S)}
      {line(0, -S, 0, S)}
    </>
  );
};

/** 메뉴 아이콘: 지금 고른 마킹 모양 */
export const MarkIcon = ({ shape, color }) => (
  <svg viewBox="-0.3 -0.3 0.6 0.6" width="16" height="16" aria-hidden="true">
    <MarkGlyph shape={shape} color={color} strokeWidth={0.07} />
  </svg>
);
