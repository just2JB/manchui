import React, { useEffect, useState } from "react";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";

const SEEN_KEY = "fmSplashSeen";
const SHOW_MS = 1500;
const FADE_MS = 350;

function alreadySeen() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * 처음 들어올 때 한 번 (브라우저 탭마다): 점들이 모여 물음표 대형 → '여기' 고리 → 이름.
 * 뒤에서는 화면이 미리 그려지고 있어서 기다리는 시간이 늘지 않는다. 누르면 바로 닫힘.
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
    const timer = window.setTimeout(() => setPhase("leave"), reduce ? 600 : SHOW_MS);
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
      <div className="fmSplash__inner">
        <FormationMark size={88} className="fmMark--splash" />
        <p className="fmSplash__name">{SERVICE_NAME}</p>
        <p className="fmSplash__sub">우리 팀 대형 · 동선</p>
      </div>
    </div>
  );
};

export default FormationSplash;
