import { useEffect } from "react";
import { holdJelly } from "../utils/jelly";

/**
 * 이 화면에 있는 동안 data-jelly 가 붙은 버튼 · 링크를 누르면 떡처럼 눌렸다가 되튄다.
 * 값은 누르는 느낌이다: icon · chip · wide · row · card (utils/jelly.js)
 */
export function useJellyButtons() {
  useEffect(() => {
    const onDown = (event) => {
      const el = event.target.closest?.("[data-jelly]");
      if (el) holdJelly(event, el, el.dataset.jelly);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
}
