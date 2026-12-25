import React, { useState } from "react";
import { dotColor } from "../about/dotColor";

/** 일곱 명이 서는 대형들. 가로 120 × 세로 64 에 그렸다 (앱 DancingStage.tsx) */
const SHAPES = [
  // V
  [[24, 12], [36, 22], [48, 32], [60, 42], [72, 32], [84, 22], [96, 12]],
  // 두 줄 엇갈림
  [[30, 20], [41, 42], [52, 20], [63, 42], [74, 20], [85, 42], [96, 20]],
  // 원
  [[40, 36], [43, 18], [51, 50], [60, 10], [69, 50], [77, 18], [80, 36]],
  // 사선
  [[22, 12], [34, 18], [46, 24], [58, 30], [70, 36], [82, 42], [94, 48]],
  // 한 줄
  [[18, 32], [32, 32], [46, 32], [60, 32], [74, 32], [88, 32], [102, 32]],
];
const DOTS = SHAPES[0].map((_, i) => dotColor(i));

/**
 * 로그인 · 소개 화면의 무대: 점선으로 갈 길을 먼저 보이고, 그 길을 따라 다음 대형으로 움직인다.
 * 한 번 움직임은 CSS 애니메이션이라, 동작 줄이기면 첫 대형에 멈춰 있고 안 보이는 탭에서는 쉰다.
 */
const LoginStage = ({ className = "" }) => {
  const [step, setStep] = useState(0);
  const from = SHAPES[step];
  const to = SHAPES[(step + 1) % SHAPES.length];
  return (
    <div className={`fmLoginStage ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 120 64">
        {/* key 가 바뀌면 다음 움직임이 처음부터 시작된다 */}
        <g key={`path${step}`} className="fmLoginStage__paths" onAnimationEnd={() => setStep((s) => (s + 1) % SHAPES.length)}>
          {DOTS.map((color, i) => (
            <line key={color} x1={from[i][0]} y1={from[i][1]} x2={to[i][0]} y2={to[i][1]} stroke={color} />
          ))}
        </g>
        <g key={`dots${step}`}>
          {DOTS.map((color, i) => (
            <circle
              key={color}
              r="2.7"
              fill={color}
              className="fmLoginStage__dot"
              style={{ "--x0": from[i][0], "--y0": from[i][1], "--x1": to[i][0], "--y1": to[i][1] }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
};

export default LoginStage;
