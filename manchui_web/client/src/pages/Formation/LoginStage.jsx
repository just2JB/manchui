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

/** 화면 비율에 맞춘 높이 (가로 120 기준). 세로 화면이면 대형을 위아래로 늘려 화면을 채운다 */
function viewHeight() {
  if (typeof window === "undefined") return 64;
  return Math.max(40, Math.round((120 * window.innerHeight) / Math.max(1, window.innerWidth)));
}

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

/** 로그인 화면 배경 전체에 깔리는 무대 */
const LoginStage = () => {
  const [step, setStep] = useState(0);
  const [h, setH] = useState(viewHeight);

  // 폰에서는 주소창이 숨거나 키보드가 올라올 때마다 높이가 바뀌어서 무대가 찌그러졌다.
  // 가로 폭이 바뀔 때(회전 · 창 크기)만 다시 잰다.
  useEffect(() => {
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      setH(viewHeight());
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) setStep((s) => s + 1);
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, []);

  // 대형은 120 × 64 로 그렸다. 가로 · 세로를 같은 비율로 줄이거나 늘려야 모양이 안 찌그러진다
  // (세로 화면이면 가로에 맞춰 가운데 띠에, 가로로 낮은 화면이면 높이에 맞춰)
  const k = Math.min(1, (h * 0.92) / 64);
  const ox = (120 - 120 * k) / 2;
  // 세로로 긴 화면이면 무대 띠를 로그인 칸 위쪽 빈 곳에 (가운데면 칸 뒤에 가려진다)
  const tall = h > 64 * 1.6;
  const oy = tall ? Math.max(2, h * 0.2 - 32 * k) : (h - 64 * k) / 2;
  const place = (shape) => shape.map(([x, y]) => [+(ox + x * k).toFixed(1), +(oy + y * k).toFixed(1)]);
  const from = place(SHAPES[(step + SHAPES.length - 1) % SHAPES.length]);
  const to = place(SHAPES[step % SHAPES.length]);
  const paths = useMemo(() => (step === 0 ? [] : to.map((p, i) => curve(from[i], p, i))), [from, to, step]);

  return (
    <svg className="fmLoginStage" viewBox={`0 0 120 ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g className="fmLoginStage__grid">
        {GRID_X.map((x) => (
          <line key={`x${x}`} x1={x} y1="0" x2={x} y2={h} />
        ))}
        {Array.from({ length: Math.floor(h / 12) }, (_, i) => (i + 1) * 12).map((y) => (
          <line key={`y${y}`} x1="0" y1={y} x2="120" y2={y} />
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
          r="3"
          className="fmLoginStage__dot"
          style={{ transform: `translate(${x}px, ${y}px)`, transitionDelay: `${i * 30}ms` }}
        />
      ))}
    </svg>
  );
};

export default LoginStage;
