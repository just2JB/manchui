import React from "react";

import { HERE_INDEX, MARK_DOTS } from "./formationBrand";

/** 여기에요? 표시: 무대 판 위 점들이 물음표 대형, 맨 아래 점이 '여기' */
const FormationMark = ({ size = 36, className = "" }) => (
  <svg
    className={`fmMark ${className}`.trim()}
    width={size}
    height={size}
    viewBox="0 0 36 36"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="1" y="1" width="34" height="34" rx="10" className="fmMark__floor" />
    <circle cx={MARK_DOTS[HERE_INDEX][0]} cy={MARK_DOTS[HERE_INDEX][1]} r="4.6" className="fmMark__here" />
    {MARK_DOTS.map(([cx, cy], i) => (
      <circle key={i} cx={cx} cy={cy} r="2.3" className="fmMark__dot" style={{ "--i": i }} />
    ))}
  </svg>
);

export default FormationMark;
