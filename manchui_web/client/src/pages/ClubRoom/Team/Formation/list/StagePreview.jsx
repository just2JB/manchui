import React, { memo } from "react";

/** 그림 칸은 4:3. 선 굵기 · 점 크기는 이 폭을 어림해서 정한다 (px) */
const ASPECT = 4 / 3;
const BOX_W = 168;
/** 무대 둘레에 두는 자리 (px) */
const PAD = 10;
/** 이만큼도 움직이지 않으면 동선을 그리지 않는다 (m) */
const MOVED = 0.35;

/** 카드의 무대: 첫 대형의 자리와, 다음 대형으로 가는 길(점선). 앱 StagePreview 와 같다 */
const StagePreview = ({ preview, className = "" }) => {
  const { w, h, dots } = preview ?? { w: 10, h: 8, dots: [] };
  // 무대가 크든 작든, 넓든 깊든 칸 안에 다 들어오게
  const boxW = Math.max(w, h * ASPECT) / (1 - (PAD * 2) / BOX_W);
  const boxH = boxW / ASPECT;
  const left = (w - boxW) / 2;
  const top = (h - boxH) / 2;
  /** 화면 1px 이 무대에서 몇 m 인지 */
  const px = boxW / BOX_W;
  const r = (dots.length > 40 ? 3 : dots.length > 20 ? 4 : 5.5) * px;
  return (
    <svg className={`fmPreview ${className}`.trim()} viewBox={`${left} ${top} ${boxW} ${boxH}`} aria-hidden="true">
      <path className="fmPreview__cross" d={`M${w / 2} ${top}V${top + boxH}M${left} ${h / 2}H${left + boxW}`} strokeWidth={px} />
      {dots.map(({ x, y, c, to }, i) =>
        to && Math.hypot(to.x - x, to.y - y) > MOVED ? (
          <line
            key={i}
            x1={x}
            y1={y}
            x2={to.x}
            y2={to.y}
            stroke={c || "currentColor"}
            strokeOpacity="0.6"
            strokeWidth={1.8 * px}
            strokeLinecap="round"
            strokeDasharray={`0.01 ${4.6 * px}`}
          />
        ) : null,
      )}
      {dots.map(({ x, y, c }, i) => (
        <circle key={i} className="fmPreview__dot" cx={x} cy={y} r={r} strokeWidth={0.7 * px} style={{ fill: c || "currentColor" }} />
      ))}
    </svg>
  );
};

export default memo(StagePreview);
