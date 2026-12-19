import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { askTilt } from "../../utils/tilt";
import { attachStage, getStage, setStageView } from "./particles";
import "./ParticleStage.css";

/** 눌러서 할 일이 따로 있는 곳 */
const CONTROLS = "a, button, input, label, summary, select, textarea, .navbar, .footer";

/**
 * 공개 페이지 뒤에 깔린 점 무대. 페이지가 바뀌어도 남아 있어서, 같은 점이 다음 페이지의 사물로 이어진다.
 * view: null(끔) · "home"(홈 첫 화면의 댄서) · things.js 의 이름, toAct: 홈의 주요 활동으로 바로 들어오는지
 */
export default function ParticleStage({ view, toAct = false }) {
  const host = useRef(null);
  const calm = Boolean(useReducedMotion());
  useEffect(() => attachStage(host.current, calm), [calm]);
  // 스크롤이 맨 위로 가는 것(ScrollToTopOnRoute)과 같은 때에 알린다. 한 장이라도 늦으면 홈의 첫 화면으로 돌아온 줄 안다
  useLayoutEffect(() => setStageView(view, toAct), [view, toAct]);

  // 사물을 누르면 한 바퀴 돌고, 빈 곳을 누르면 물결이 퍼진다
  useEffect(() => {
    if (!view || view === "home" || calm) return undefined;
    const hit = (e) => (e.target.closest?.(CONTROLS) ? -1 : (getStage()?.hitsThing(e.clientX, e.clientY) ?? -1));
    const onClick = (e) => {
      if (e.target.closest?.(CONTROLS)) return;
      askTilt();
      getStage()?.press(e.clientX, e.clientY, hit(e));
    };
    const onMove = (e) => {
      if (e.pointerType === "mouse") document.body.classList.toggle("stage-hover", hit(e) >= 0);
    };
    window.addEventListener("click", onClick);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onMove);
      document.body.classList.remove("stage-hover");
    };
  }, [view, calm]);

  return <div ref={host} className="particle-stage" hidden={!view} aria-hidden="true" />;
}
