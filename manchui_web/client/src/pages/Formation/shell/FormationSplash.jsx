import React, { useEffect, useState } from "react";
import { FRONT_COLOR, SERVICE_NAME } from "./formationBrand";

const SEEN_KEY = "fmSplashSeen";
const SHOW_MS = 1800;
const FADE_MS = 350;

/* 작은 무대: 한 줄로 서 있다가 바로 재생 표시(▶) 대형으로. viewBox 100 × 64, 마지막이 맨 앞 사람 */
const FROM = [[15, 52], [29, 52], [43, 52], [57, 52], [71, 52], [85, 52]];
// 세모는 왼쪽이 무거워 보여서 한가운데보다 조금 오른쪽에
const TO = [[35, 52], [35, 32], [35, 12], [55, 42], [55, 22], [75, 32]];
const GRID_X = [15, 25, 35, 45, 55, 65, 75, 85];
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
 * 처음 들어올 때 한 번 (브라우저 탭마다). 칸 위에서 사람들이 탁탁 자리를 잡다가
 * 바로 재생 표시 대형으로 모이고 → 이름. 뒤에서는 화면이 미리 그려진다. 누르면 바로 닫힘.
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
            <line key={`y${y}`} x1="7" y1={y} x2="93" y2={y} />
          ))}
        </g>
        {FROM.map(([x0, y0], i) => (
          <circle
            key={i}
            r="4.4"
            className="fmSplash__dot"
            style={{
              "--x0": x0,
              "--y0": y0,
              "--x1": TO[i][0],
              "--y1": TO[i][1],
              "--i": i,
              fill: i === FROM.length - 1 ? FRONT_COLOR : undefined,
            }}
          />
        ))}
      </svg>
      <p className="fmSplash__name">{SERVICE_NAME}</p>
    </div>
  );
};

export default FormationSplash;
