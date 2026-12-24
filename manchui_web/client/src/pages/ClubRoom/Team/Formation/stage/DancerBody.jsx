import React, { memo } from "react";
import { DANCER_RADIUS } from "../model/formationModel";

/** 점 색이 밝으면 진한 숫자, 어두우면 흰 숫자 */
function numberInk(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ""));
  if (!m) return "#141414";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "rgba(20, 20, 20, 0.88)" : "#ffffff";
}

/** 무대 위 사람 하나: 색 점 · 번호 · 이름. 자리는 감싸는 쪽이 옮긴다 */
const DancerBody = ({ index, color, name }) => (
  <>
    <circle r={DANCER_RADIUS} fill={color} className="fmDancer__dot" />
    <circle r={DANCER_RADIUS - 0.035} className="fmDancer__shine" />
    <text className="fmDancer__num" fill={numberInk(color)} fontSize={index + 1 >= 10 ? 0.25 : 0.3} dominantBaseline="central">
      {index + 1}
    </text>
    {name ? (
      <text className="fmDancer__name" y={DANCER_RADIUS + 0.33}>
        {name}
      </text>
    ) : null}
  </>
);

export default memo(DancerBody);
