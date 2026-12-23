import React, { useEffect, useState } from "react";
import { SERVICE_NAME } from "./formationBrand";

const SEEN_KEY = "fmSplashSeen";
const SHOW_MS = 1800;
const FADE_MS = 350;

/* 편집기 여는 중 화면과 같은 작은 무대: 두 줄로 서 있다가 바로 물음표 대형으로. viewBox 100 × 64 */
const FROM = [
  [18, 22], [34, 22], [50, 22], [66, 22], [82, 22],
  [26, 42], [42, 42], [58, 42], [74, 42],
];
const TO = [
  [38, 20], [42, 12], [50, 9], [58, 12], [62, 20],
  [58, 27.5], [51.5, 32.5], [50, 40.5], [50, 53],
];
const GRID_X = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const GRID_Y = [12, 22, 32, 42, 52];

function alreadySeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/** 대형 하나를 바로 여는 주소인지 (공유 링크 등). 그때는 보려던 것을 가리지 않는다 */
const opensChoreo = () => /^\/formation\/(me|team\/[^/]+)\/[^/]+/.test(window.location.pathname);

/**
 * 처음 들어올 때 한 번 (브라우저 탭마다). 편집기 여는 중 화면처럼 칸 위에서 사람들이 탁탁 자리를 잡다가
 * 바로 물음표 대형으로 모이고 → 이름. 뒤에서는 화면이 미리 그려진다. 누르면 바로 닫힘.
 */
const FormationSplash = () => {
  const [phase, setPhase] = useState(() => (alreadySeen() || opensChoreo() ? "done" : "show"));

  // 이번에 건너뛰었어도 이 탭에서는 다시 나오지 않는다 (로그인하고 돌아왔을 때 등)
  useEffect(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* 저장 못 하면 다음에 또 나온다 */
    }
  }, []);

  useEffect(() => {
    if (phase !== "show") return undefined;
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
        {FROM.map(([x0, y0], i) => (
          <circle
            key={i}
            r="3.2"
            className="fmSplash__dot"
            style={{ "--x0": x0, "--y0": y0, "--x1": TO[i][0], "--y1": TO[i][1], "--i": i }}
          />
        ))}
      </svg>
      <p className="fmSplash__name">{SERVICE_NAME}</p>
    </div>
  );
};

export default FormationSplash;
