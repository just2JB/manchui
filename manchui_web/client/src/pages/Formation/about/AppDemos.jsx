import React from "react";
import { dotColor } from "./dotColor";
import { useVisibleMotion } from "./useVisibleMotion";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/* 앱에만 있는 기능의 시연. 그리는 법은 FormationDemos 와 같다 (viewBox 120 × 72) */

/** 영상 속 사람. 발이 (0, 0) 이고 키는 18 */
const Dancer = ({ color }) => (
  <g className="fmDemo__body">
    <path d="M-1.5 -5.5 L-2 -0.8 M1.5 -5.5 L2 -0.8" className="fmDemo__leg" />
    <g transform="translate(-2.4 -11.2)">
      <path d="M0 0 L-1.8 5" className="fmDemo__arm fmDemo__arm--left" stroke={color} />
    </g>
    <g transform="translate(2.4 -11.2)">
      <path d="M0 0 L1.8 5" className="fmDemo__arm fmDemo__arm--right" stroke={color} />
    </g>
    <rect x="-3" y="-12.4" width="6" height="7.6" rx="2.4" fill={color} />
    <circle cy="-15.4" r="2.6" className="fmDemo__face" />
  </g>
);

/** 세 사람이 오가는 두 대형. [가로, 앞뒤] 0 ~ 1 */
const TRIO = [
  [[0.18, 0.35], [0.3, 0.8]],
  [[0.5, 0.35], [0.5, 0.1]],
  [[0.82, 0.35], [0.7, 0.8]],
];
/** 객석에서 찍은 영상: 앞에 선 사람일수록 아래에 크게 */
const inVideo = ([x, y]) => [8 + 46 * x, 32 + 17 * y, 0.85 + 0.4 * y];
/** 위에서 본 무대 */
const onStage = ([x, y]) => [66 + 46 * x, 11 + 36 * y, 1];
const route = ([from, to], place) => {
  const [x0, y0, s0] = place(from);
  const [x1, y1, s1] = place(to);
  return { "--x0": x0, "--y0": y0, "--s0": s0, "--x1": x1, "--y1": y1, "--s1": s1 };
};

/** 영상과 함께 재생: 왼쪽 영상과 오른쪽 무대에서 같은 순간에 같은 자리로 움직인다 */
export const DemoVideo = () => {
  const ref = useVisibleMotion();
  return (
    <svg ref={ref} className="fmDemo" viewBox="0 0 120 72" aria-hidden="true">
      <rect x="4" y="4" width="54" height="50" rx="3" className="fmDemo__screen" />
      <path d="M4 30 H58 V51 a3 3 0 0 1 -3 3 H7 a3 3 0 0 1 -3 -3 Z" className="fmDemo__screenFloor" />
      <rect x="62" y="4" width="54" height="50" rx="3" className="fmDemo__floor" />
      <g className="fmDemo__grid">
        {[71, 80, 89, 98, 107].map((x) => (
          <line key={x} x1={x} y1="4" x2={x} y2="54" />
        ))}
        {[14, 24, 34, 44].map((y) => (
          <line key={y} x1="62" y1={y} x2="116" y2={y} />
        ))}
      </g>
      {TRIO.map((path, i) => (
        <g key={i} className="fmDemo__meet" style={route(path, inVideo)}>
          <Dancer color={dotColor(i)} />
        </g>
      ))}
      {TRIO.map((path, i) => (
        <circle key={i} r="4" fill={dotColor(i)} className="fmDemo__meet" style={route(path, onStage)} />
      ))}
      <rect x="4" y="63" width="112" height="2" rx="1" className="fmDemo__move" />
      <line x1="4" x2="4" y1="59.5" y2="68.5" className="fmDemo__head fmDemo__seek" />
    </svg>
  );
};

/** 플레이어: 고른 구간만 되풀이하고 느리게 본다 */
export const DemoPlayer = () => {
  const ref = useVisibleMotion();
  return (
    <svg ref={ref} className="fmDemo" viewBox="0 0 120 72" aria-hidden="true">
      <rect x="26" y="4" width="68" height="38" rx="3" className="fmDemo__screen" />
      <path d="M26 31 H94 V39 a3 3 0 0 1 -3 3 H29 a3 3 0 0 1 -3 -3 Z" className="fmDemo__screenFloor" />
      <g className="fmDemo__step">
        <Dancer color={dotColor(5)} />
      </g>
      <rect x="10" y="49" width="100" height="2" rx="1" className="fmDemo__move" />
      <rect x="42" y="46.5" width="40" height="7" rx="1" className="fmDemo__loop" />
      <path d="M42 45.5 V54.5 M82 45.5 V54.5" className="fmDemo__loopEdge" />
      <line x1="42" x2="42" y1="45" y2="55" className="fmDemo__head fmDemo__again" />
      <rect x="49" y="59" width="22" height="10" rx="5" className="fmDemo__chipSet" />
      {[
        [36, "0.5×"],
        [60, "0.75×"],
        [84, "1×"],
      ].map(([x, label]) => (
        <text key={label} x={x} y="65.7" className="fmDemo__chip">
          {label}
        </text>
      ))}
    </svg>
  );
};

/** 폰 속 대형 카드 여섯 장: 카드 가운데에서 잰 자리 */
const CARDS = [
  [[-4, 0], [0, 0], [4, 0]],
  [[-4, -3], [0, 3], [4, -3]],
  [[0, -3.4], [-4, 2.4], [4, 2.4]],
  [[-4, -3], [0, 0], [4, 3]],
  [[-4, -2.4], [4, -2.4], [0, 3.2]],
  [[-3, -3], [3, -3], [-3, 3], [3, 3]],
];
/** 빗금 친 그림: 와이파이 없음 · 계정 없음 */
const Without = ({ x, label, children }) => (
  <g transform={`translate(${x} 33)`}>
    {children}
    <path d="M-8.5 -8.5 L8.5 8.5" className="fmDemo__slashGap" />
    <path d="M-8.5 -8.5 L8.5 8.5" className="fmDemo__sign" />
    <text y="19" className="fmDemo__front">
      {label}
    </text>
  </g>
);

/** 기기에 저장: 인터넷도 계정도 없이 폰에 있는 대형들 (움직이지 않는 그림) */
export const DemoDevice = () => (
  <svg className="fmDemo" viewBox="0 0 120 72" aria-hidden="true">
    <rect x="42" y="2" width="36" height="68" rx="5" className="fmDemo__phone" />
    {CARDS.map((dots, i) => (
      <g key={i} transform={`translate(${52 + (i % 2) * 16} ${14 + Math.floor(i / 2) * 20})`}>
        <rect x="-6.5" y="-6.5" width="13" height="13" rx="2" className="fmDemo__inner" />
        {dots.map(([x, y], n) => (
          <circle key={n} cx={x} cy={y} r="1.5" fill={dotColor(i + n)} />
        ))}
        <rect x="-6.5" y="8.5" width="8" height="1.4" rx="0.7" className="fmDemo__move" />
      </g>
    ))}
    <Without x={21} label={t("인터넷")}>
      <path d="M-10 -2.4 a14.2 14.2 0 0 1 20 0 M-5.6 2.2 a8 8 0 0 1 11.2 0" className="fmDemo__sign" />
      <circle cy="6.8" r="1.6" className="fmDemo__person" />
    </Without>
    <Without x={99} label={t("로그인#항목")}>
      <circle cy="-3.6" r="3.8" className="fmDemo__person" />
      <path d="M-7.2 8.4 a7.2 7.2 0 0 1 14.4 0 Z" className="fmDemo__person" />
    </Without>
  </svg>
);
