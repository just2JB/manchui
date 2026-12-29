import React, { memo } from "react";

/** 몸의 어두운 부분. 버튼을 감싼 고리의 눈도 같은 색이다 */
export const DARK = "#18181a";
const LIGHT = "#ffffff";
const EYE = { w: 11, h: 19, shut: 4 };
const PUDDING = "M9 95C4 95 1 91 2 85C7 40 20 9 50 9S93 40 98 85C99 91 96 95 91 95Z";

/** eye: 두 눈의 가운데 x · y, 가운데에서 눈까지 (그림 크기는 100). 앱 JellyBody.tsx 와 같은 그림이다. beer · soju 는 동아리방에만 있다 */
const ART = {
  pudding: { eye: [50, 54, 11], draw: (color) => <path d={PUDDING} fill={color} /> },
  phones: {
    eye: [50, 57, 11],
    draw: (color) => (
      <>
        <path d={PUDDING} fill={color} />
        <path d="M14 58C12 22 28 6 50 6S88 22 86 58" fill="none" stroke={LIGHT} strokeWidth={8} />
        <rect x={3} y={46} width={19} height={32} rx={9} fill={LIGHT} />
        <rect x={78} y={46} width={19} height={32} rx={9} fill={LIGHT} />
      </>
    ),
  },
  bottle: {
    eye: [50, 66, 11],
    draw: (color) => (
      <>
        <rect x={34} y={2} width={32} height={15} rx={5} fill={LIGHT} />
        <rect x={40} y={15} width={20} height={10} fill={color} />
        <rect x={22} y={22} width={56} height={75} rx={17} fill={color} />
        <path d="M29 40a10 10 0 0 1 10-11h22a10 10 0 0 1 10 11v3q-10.500 6-21 0t-21 0z" fill={DARK} opacity={0.28} />
      </>
    ),
  },
  shoe: {
    eye: [31, 57, 10],
    draw: (color) => (
      <>
        <path d="M20 10H47Q53 10 54 17L56 32Q58 44 72 48Q95 54 96 73V82H10V20Q10 10 20 10Z" fill={color} />
        <path d="M74 82Q74 63 88 56Q96 63 96 73V82Z" fill={LIGHT} />
        <rect x={3} y={80} width={96} height={15} rx={7.5} fill={LIGHT} />
        <path d="M46 22L58 20M48 33L61 30M53 43L66 38" stroke={LIGHT} strokeWidth={5.5} strokeLinecap="round" fill="none" />
      </>
    ),
  },
  speaker: {
    eye: [50, 26, 12],
    draw: (color) => (
      <>
        <rect x={15} y={3} width={70} height={94} rx={17} fill={color} />
        <circle cx={50} cy={66} r={22} fill={DARK} />
        <circle cx={50} cy={66} r={14} fill={color} />
        <circle cx={50} cy={66} r={5.5} fill={DARK} />
      </>
    ),
  },
  tape: {
    eye: [50, 50, 9],
    eyeColor: LIGHT,
    draw: (color) => (
      <>
        <path d="M50 84H98V95H50Z" fill={color} />
        <circle cx={50} cy={50} r={45} fill={color} />
        <circle cx={50} cy={50} r={35} fill="none" stroke={DARK} strokeOpacity={0.22} strokeWidth={2.5} />
        <circle cx={50} cy={50} r={26} fill={DARK} />
      </>
    ),
  },
  mirror: {
    eye: [50, 55, 11],
    draw: (color) => (
      <>
        <path d="M25 86L18 97M75 86L82 97" stroke={color} strokeWidth={8} strokeLinecap="round" fill="none" />
        <path d="M15 82V38A35 35 0 0 1 85 38V82Q85 91 76 91H24Q15 91 15 82Z" fill={color} />
        <path d="M25 77V38A25 25 0 0 1 75 38V77Q75 81 71 81H29Q25 81 25 77Z" fill="#dfe8ee" />
        <path d="M36 38L49 25M42 41L58 25" stroke={LIGHT} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      </>
    ),
  },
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

/** 도우미의 몸과 눈. 움직임은 이것을 담은 요소를 눌러서 만든다. asleep: 눈을 감는다 */
const JellyBody = ({ size, color, figure, asleep = false }) => {
  const { eye, eyeColor = DARK, draw } = ART[figure];
  const [x, y, gap] = eye;
  const h = asleep ? EYE.shut : EYE.h;
  return (
    <svg className="fmJelly" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {draw(color)}
      {[-1, 1].map((side) => (
        <rect key={side} x={x + side * gap - EYE.w / 2} y={y - h / 2} width={EYE.w} height={h} rx={Math.min(EYE.w, h) / 2} fill={eyeColor} />
      ))}
    </svg>
  );
};

export default memo(JellyBody);
