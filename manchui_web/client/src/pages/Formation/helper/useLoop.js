import { useLayoutEffect, useRef } from "react";
import { isReducedMotion } from "../../../utils/jelly";

/** 이 간격으로 모양을 뽑아 브라우저에 맡긴다. 그 사이는 브라우저가 잇는다 */
const STEP_MS = 40;

/**
 * 되풀이하는 움직임. 돌려준 ref 를 움직일 요소에 단다. 움직임 줄이기에서는 still(ms) 에 멈춰 있다.
 * draw(ms): 그때의 모양 { opacity, transform } (바뀔 때마다 처음부터 다시 한다) · wait: 시작하기까지
 */
export function useLoop(draw, { length, still, wait = 350 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (isReducedMotion() || !el.animate) {
      Object.assign(el.style, draw(still));
      return undefined;
    }
    const count = Math.ceil(length / STEP_MS);
    const frames = Array.from({ length: count + 1 }, (_, i) => draw((length * i) / count));
    const loop = el.animate(frames, { duration: length, delay: wait, iterations: Infinity, fill: "backwards" });
    return () => loop.cancel();
  }, [draw, length, still, wait]);
  return ref;
}
