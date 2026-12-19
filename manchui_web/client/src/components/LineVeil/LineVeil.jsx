import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { ABOUT_LOGO, FLOW_SECONDS, home, HOME_EXTRAS } from "../ParticleStage/particles";
import { drawLines } from "./lines";
import "./LineVeil.css";

/** 홈에서 그릴 것이 없는지 (선 다발 · 소개 로고를 둘 다 꺼 두었으면) */
const QUIET_HOME = !HOME_EXTRAS && !ABOUT_LOGO;
/** 그럴 때 홈으로 처음 들어오면 첫 화면의 댄서가 다 그려지고 나서 켠다. 아무리 늦어도 이만큼(ms) 뒤에는 */
const LATE_MAX_MS = 15000;

/**
 * 홈의 첫 화면에서 나란한 선 다발이 3D 공간을 돌아다닌다 (댄서의 결과 같은 선). 소개에는 따라오지 않는다. 지금은 꺼 두었다 (HOME_EXTRAS).
 * 주요 활동에서 내려와 사물로 모이고, 영상의 테두리가 되고, 주요 행적에서는 첫 해의 점으로 빨려 들어간다.
 * 소개의 만취 로고가 차오르는 것도 여기서 그린다 (logoSheet.js).
 * 페이지를 옮길 때는 다음 사물의 자리로 모여 돌고 이어진다.
 * 페이지가 바뀌어도 남아 있도록 레이아웃에 둔다. view 는 ParticleStage 와 같은 값
 */
export default function LineVeil({ view }) {
  const canvas = useRef(null);
  const lines = useRef(null);
  const now = useRef(view);
  const calm = Boolean(useReducedMotion());
  /** 아직 안 켰으면 지금 켠다 (아래 effect 가 채운다) */
  const begin = useRef(() => {});
  useEffect(() => {
    const el = canvas.current;
    let alive = true;
    let wait = 0;
    const start = () => {
      clearTimeout(wait);
      if (!alive || lines.current) return;
      lines.current = drawLines(el, { calm });
      lines.current?.setView(now.current);
    };
    // 홈에서 다른 페이지로 갈 때 아직 안 켰으면: 댄서로 들어가는 동안(선은 어차피 안 보인다) 셰이더를 받으면 화면이 걸리니, 다 들어간 뒤 한가할 때
    begin.current = () => {
      clearTimeout(wait);
      wait = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 2000 }) : start()), 2600);
    };
    const stop = () => {
      lines.current?.stop();
      lines.current = null;
    };
    // 휴대폰에서 다른 앱에 다녀오면 그래픽 카드가 그림을 잃기도 한다. 돌려받으면 처음부터 다시 그린다
    const onLost = (e) => { e.preventDefault(); stop(); };
    // 선 셰이더는 받는 데 몇 초 걸린다. 홈에서 그릴 것이 없으면 첫 화면의 댄서가 다 그려진 뒤에, 브라우저가 한가할 때 받는다
    if (now.current === "home" && QUIET_HOME) {
      const since = performance.now();
      const check = () => {
        if (!alive || lines.current) return;
        if (home.flow < FLOW_SECONDS && performance.now() - since < LATE_MAX_MS) { wait = setTimeout(check, 500); return; }
        wait = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 2000 }) : start()), 1200);
      };
      wait = setTimeout(check, 1000);
    } else start();
    el.addEventListener("webglcontextlost", onLost);
    el.addEventListener("webglcontextrestored", start);
    return () => {
      alive = false;
      clearTimeout(wait);
      begin.current = () => {};
      el.removeEventListener("webglcontextlost", onLost);
      el.removeEventListener("webglcontextrestored", start);
      stop();
    };
  }, [calm]);
  // 스크롤이 맨 위로 가는 것과 같은 때에 알린다 (ParticleStage 와 같다)
  useLayoutEffect(() => {
    now.current = view;
    if (!lines.current && view && !(view === "home" && QUIET_HOME)) begin.current(); // 홈에서 다른 페이지로 가면 켠다
    else lines.current?.setView(view);
  }, [view]);
  return <canvas ref={canvas} className="line-veil" hidden={!view} aria-hidden="true" />;
}
