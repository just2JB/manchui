import React from "react";

/** 대형 서비스 표시: 무대 위 점 다섯 개 (V 대형) */
const FormationMark = ({ size = 36 }) => (
  <svg className="fmMark" width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="34" height="34" rx="10" className="fmMark__floor" />
    {[
      [9, 11],
      [13.5, 18],
      [18, 25],
      [22.5, 18],
      [27, 11],
    ].map(([cx, cy]) => (
      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" className="fmMark__dot" />
    ))}
  </svg>
);

export default FormationMark;
