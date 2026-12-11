import React from "react";
import { MARK_HERE, MARK_PATH } from "./formationBrand";

/**
 * 여기? 표시: 물음표의 선은 대형 편집기의 이동 동선(점선), 아래 점은 댄서 점.
 */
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
      <path d={MARK_PATH} className="fmMark__path" />
      <circle cx={MARK_HERE[0]} cy={MARK_HERE[1]} r="2.8" className="fmMark__dot" />
    </svg>
  );
};

export default FormationMark;
