import React, { useEffect, useState } from "react";
import { SERVICE_NAME } from "./formationBrand";

const SEEN_KEY = "fmSplashSeen";
const SHOW_MS = 2000;
const FADE_MS = 350;

/* 편집기 여는 중 화면과 같은 작은 무대: 한 줄 → V → 물음표(맨 아래 점이 '여기'). viewBox 100 × 64 */
const SHAPES = [
  [[20, 32], [35, 32], [50, 32], [65, 32], [80, 32]],
  [[20, 16], [35, 28], [50, 42], [65, 28], [80, 16]],
  [[40, 18], [50, 10], [60, 18], [51, 30], [50, 52]],
];
const HERE = 4;
const GRID_X = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const GRID_Y = [12, 22, 32, 42, 52];

function alreadySeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * 처음 들어올 때 한 번 (브라우저 탭마다). 편집기 여는 중 화면처럼 칸 위에서 사람들이 탁탁 자리를 잡다가
 * 마지막에 물음표 대형이 되고 '여기' 고리 → 이름. 뒤에서는 화면이 미리 그려진다. 누르면 바로 닫힘.
 */
const FormationSplash = () => {
  const [phase, setPhase] = useState(() => (alreadySeen() ? "done" : "show"));

  useEffect(() => {
    if (phase !== "show") return undefined;
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* 저장 못 해도 이번엔 보여 준다 */
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setPhase("leave"), reduce ? 700 : SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "leave") return undefined;
    const timer = window.setTimeout(() => setPhase("done"), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "done") return null;
  return (
    <div
      className={`fmSplash${phase === "leave" ? " fmSplash--leave" : ""}`}
      role="presentation"
      onClick={() => setPhase("leave")}
    >
      <svg className="fmSplash__stage" viewBox="0 0 100 64" aria-hidden="true">
        <g className="fmSplash__grid">
          {GRID_X.map((x) => (
            <line key={`x${x}`} x1={x} y1="4" x2={x} y2="60" />
          ))}
          {GRID_Y.map((y) => (
            <line key={`y${y}`} x1="4" y1={y} x2="96" y2={y} />
          ))}
        </g>
        {SHAPES[0].map((_, i) => {
          const style = {};
          SHAPES.forEach((shape, k) => {
            style[`--x${k}`] = shape[i][0];
            style[`--y${k}`] = shape[i][1];
          });
          return (
            <g key={i} className="fmSplash__dot" style={style}>
              {i === HERE ? <circle r="5.6" className="fmSplash__ring" /> : null}
              <circle r="3.4" />
            </g>
          );
        })}
      </svg>
      <p className="fmSplash__name">{SERVICE_NAME}</p>
    </div>
  );
};

export default FormationSplash;
