import React, { useEffect, useMemo, useState } from "react";

/*
 * 로그인 화면 위 작은 무대: 일곱 명이 대형을 계속 바꾸고, 지나간 동선이 점선으로 잠깐 남는다.
 * viewBox 120 × 64. 동작 줄이기 설정이면 첫 대형에 멈춘다.
 */
const SHAPES = [
  // 한 줄
  [[18, 32], [32, 32], [46, 32], [60, 32], [74, 32], [88, 32], [102, 32]],
  // V
  [[24, 12], [36, 22], [48, 32], [60, 42], [72, 32], [84, 22], [96, 12]],
  // 두 줄 엇갈림
  [[30, 22], [52, 22], [74, 22], [96, 22], [41, 42], [63, 42], [85, 42]],
  // 원
  [[60, 10], [77, 18], [80, 36], [69, 50], [51, 50], [40, 36], [43, 18]],
  // 사선
  [[22, 12], [34, 18], [46, 24], [58, 30], [70, 36], [82, 42], [94, 48]],
  // 물음표
  [[50, 18], [55, 10], [64, 9], [70, 16], [64, 25], [60, 34], [60, 52]],
];
const STEP_MS = 2200;
const GRID_X = [12, 24, 36, 48, 60, 72, 84, 96, 108];
const GRID_Y = [10, 20, 30, 40, 50];

/** 한 점의 이동 동선: 살짝 휜 곡선 */
function curve([x0, y0], [x1, y1], i) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const bend = (i % 2 ? 1 : -1) * Math.min(10, Math.hypot(x1 - x0, y1 - y0) * 0.25);
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const cx = mx + (-(y1 - y0) / len) * bend;
  const cy = my + ((x1 - x0) / len) * bend;
  return `M${x0} ${y0} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1} ${y1}`;
}

const LoginStage = () => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) setStep((s) => s + 1);
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, []);

  const from = SHAPES[(step + SHAPES.length - 1) % SHAPES.length];
  const to = SHAPES[step % SHAPES.length];
  const paths = useMemo(() => (step === 0 ? [] : to.map((p, i) => curve(from[i], p, i))), [from, to, step]);

  return (
    <svg className="fmLoginStage" viewBox="0 0 120 64" aria-hidden="true">
      <rect x="2" y="2" width="116" height="60" rx="4" className="fmLoginStage__floor" />
      <g className="fmLoginStage__grid">
        {GRID_X.map((x) => (
          <line key={`x${x}`} x1={x} y1="2" x2={x} y2="62" />
        ))}
        {GRID_Y.map((y) => (
          <line key={`y${y}`} x1="2" y1={y} x2="118" y2={y} />
        ))}
      </g>
      {/* key 가 바뀌면 다시 그려져서 동선이 매번 새로 나타났다 사라진다 */}
      <g key={step} className="fmLoginStage__paths">
        {paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {to.map(([x, y], i) => (
        <circle
          key={i}
          r="3.6"
          className="fmLoginStage__dot"
          style={{ transform: `translate(${x}px, ${y}px)`, transitionDelay: `${i * 30}ms` }}
        />
      ))}
    </svg>
  );
};

export default LoginStage;
