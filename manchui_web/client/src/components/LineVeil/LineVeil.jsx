import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { drawLines } from "./lines";
import "./LineVeil.css";

/**
 * 홈의 첫 화면에서 나란한 선 다발이 3D 공간을 돌아다닌다 (맨 아래 댄서의 결과 같은 선). 소개에는 따라오지 않는다.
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
  useEffect(() => {
    const el = canvas.current;
    const start = () => {
      lines.current = drawLines(el, { calm });
      lines.current?.setView(now.current);
    };
    const stop = () => {
      lines.current?.stop();
      lines.current = null;
    };
    // 휴대폰에서 다른 앱에 다녀오면 그래픽 카드가 그림을 잃기도 한다. 돌려받으면 처음부터 다시 그린다
    const onLost = (e) => { e.preventDefault(); stop(); };
    start();
    el.addEventListener("webglcontextlost", onLost);
    el.addEventListener("webglcontextrestored", start);
    return () => {
      el.removeEventListener("webglcontextlost", onLost);
      el.removeEventListener("webglcontextrestored", start);
      stop();
    };
  }, [calm]);
  // 스크롤이 맨 위로 가는 것과 같은 때에 알린다 (ParticleStage 와 같다)
  useLayoutEffect(() => {
    now.current = view;
    lines.current?.setView(view);
  }, [view]);
  return <canvas ref={canvas} className="line-veil" hidden={!view} aria-hidden="true" />;
}
