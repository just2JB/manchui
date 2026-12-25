import { useEffect } from "react";
import { feelBySize, holdJelly } from "../utils/jelly";

const PRESSABLE = "button, a[href], summary, [role='button']";

/**
 * 이 화면에 있는 동안 data-jelly 가 붙은 버튼 · 링크를 누르면 떡처럼 눌렸다가 되튄다.
 * 값은 누르는 느낌이다: icon · chip · wide · row · card (utils/jelly.js), none 이면 눌리지 않는다.
 * all: 표시가 없는 버튼 · 링크도 크기에 맞는 느낌으로 눌린다
 */
export function useJellyButtons(all = false) {
  useEffect(() => {
    const target = all ? `[data-jelly], ${PRESSABLE}` : "[data-jelly]";
    const onDown = (event) => {
      const el = event.target.closest?.(target);
      const feel = el?.dataset.jelly ?? (el && feelBySize(el.offsetWidth, el.offsetHeight));
      if (feel && feel !== "none") holdJelly(event, el, feel);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [all]);
}
