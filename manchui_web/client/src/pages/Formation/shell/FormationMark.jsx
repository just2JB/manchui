import React from "react";
import { FRONT_COLOR, MARK_DOTS, MARK_FRONT, MARK_R } from "./formationBrand";

/** 대형 서비스의 표시: 재생 표시(▶)로 선 여섯 사람 */
const FormationMark = ({ size = 36, className = "" }) => {
  return (
    <svg
      className={`fmMark ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="34" height="34" rx="10" className="fmMark__floor" />
      {MARK_DOTS.map(([x, y]) => (
        <circle key={`${x} ${y}`} cx={x} cy={y} r={MARK_R} className="fmMark__dot" />
      ))}
      <circle cx={MARK_FRONT[0]} cy={MARK_FRONT[1]} r={MARK_R} fill={FRONT_COLOR} />
    </svg>
  );
};

export default FormationMark;
