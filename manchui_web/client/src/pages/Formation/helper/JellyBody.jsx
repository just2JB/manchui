import React, { memo } from "react";

/** 몸의 어두운 부분 */
const DARK = "#18181a";
const LIGHT = "#ffffff";
const EYE = { w: 11, h: 19 };
const PUDDING = "M9 95C4 95 1 91 2 85C7 40 20 9 50 9S93 40 98 85C99 91 96 95 91 95Z";

/** eye: 두 눈의 가운데 x · y, 가운데에서 눈까지 (그림 크기는 100). */
const ART = {
  pudding: { eye: [50, 54, 11], draw: (color) => <path d={PUDDING} fill={color} /> },
  beer: {
    eye: [43, 70, 11],
    draw: (color) => (
      <>
        <path d="M72 48H80Q93 48 93 61V69Q93 82 80 82H72" fill="none" stroke={color} strokeWidth={9} />
        <path d="M11 32H75V83Q75 97 61 97H25Q11 97 11 83Z" fill={color} />
        <path d="M17 40C7 41 2 33 6 26C3 16 13 8 22 12C28 2 44 1 50 9C60 4 73 9 73 19C82 22 83 35 73 39V48C73 57 61 57 61 48V42H17Z" fill={LIGHT} />
      </>
    ),
  },
  soju: {
    eye: [50, 65, 11],
    draw: (color) => (
      <>
        <rect x={37} y={2} width={26} height={12} rx={4} fill={LIGHT} />
        <path d="M41 12H59V22Q59 30 66 35Q78 42 78 55V84Q78 98 64 98H36Q22 98 22 84V55Q22 42 34 35Q41 30 41 22Z" fill={color} />
        <rect x={28} y={49} width={44} height={32} rx={5} fill={LIGHT} />
      </>
    ),
  },
};

/** 도우미의 몸과 눈. 움직임은 이것을 담은 요소를 눌러서 만든다. */
const JellyBody = ({ size, color, figure }) => {
  const { eye, draw } = ART[figure];
  const [x, y, gap] = eye;
  return (
    <svg className="fmJelly" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {draw(color)}
      {[-1, 1].map((side) => (
        <rect key={side} x={x + side * gap - EYE.w / 2} y={y - EYE.h / 2} width={EYE.w} height={EYE.h} rx={EYE.w / 2} fill={DARK} />
      ))}
    </svg>
  );
};

export default memo(JellyBody);
