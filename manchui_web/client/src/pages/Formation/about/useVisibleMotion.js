import { useEffect, useRef } from "react";

/** 소개 그림(svg)을 화면에 보일 때만 움직인다: CSS 애니메이션은 클래스로, SVG 애니메이션은 pause · unpause 로 */
export function useVisibleMotion() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const setRunning = (on) => {
      el.classList.toggle("fmDemo--off", !on);
      if (on) el.unpauseAnimations?.();
      else el.pauseAnimations?.();
    };
    setRunning(false);
    const io = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}
