import { useEffect } from "react";
import useEvent from "../../../../../hooks/useEvent";

/*
 * 떠 있는 창 · 메뉴 닫기.
 * 리스너는 떠 있는 동안 한 번만 단다. 그릴 때마다 다시 달면, 같은 입력을 먼저 받은 곳에서
 * 화면이 다시 그려지는 사이(Esc 로 고르기 풀기 등) 새로 단 리스너가 그 입력을 놓친다.
 */

/** Esc 로 닫기. top: 아래에 깔린 창보다 먼저 받고, 그 창에는 넘기지 않는다 */
export function useEscape(onEscape, { top = false } = {}) {
  const escape = useEvent(onEscape);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (top) event.stopImmediatePropagation();
      escape(event);
    };
    window.addEventListener("keydown", onKey, top);
    return () => window.removeEventListener("keydown", onKey, top);
  }, [escape, top]);
}

/** 누른 자리에 뜨는 메뉴: Esc 와, 바깥을 누르거나 창 크기가 바뀌면(onOutside, 없으면 onClose) 닫는다 */
export function useMenuDismiss(boxRef, onClose, onOutside = onClose) {
  useEscape(() => onClose());
  const leave = useEvent(() => onOutside());
  useEffect(() => {
    const onDown = (event) => {
      if (!boxRef.current?.contains(event.target)) leave();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", leave);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", leave);
    };
  }, [boxRef, leave]);
}

/** active 인 동안 root 안의 다른 곳을 누르면 닫는다. keep 선택자에 걸리는 곳(무대 · 메뉴 · 떠 있는 창 등)은 그대로 둔다 */
export function useDismissOutside(active, { root, keep, onDismiss }) {
  const dismiss = useEvent(onDismiss);
  useEffect(() => {
    if (!active) return undefined;
    const onDown = ({ target }) => {
      if (!(target instanceof Element) || !target.closest(root) || target.closest(keep)) return;
      dismiss();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [active, root, keep, dismiss]);
}
