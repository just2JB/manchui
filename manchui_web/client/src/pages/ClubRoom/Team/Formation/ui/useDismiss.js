import { useEffect, useRef } from "react";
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

/** 적던 글자 · 숫자를 반영시킨다 (포커스가 빠질 때 반영하는 칸). 아이폰은 버튼을 눌러도 입력칸에 포커스가 남는다 */
export const settleInput = () => document.activeElement?.blur();

/**
 * 창 바깥 배경을 눌러 닫기: 돌려주는 것을 배경에 펼쳐 넣는다. 배경에서 눌러 배경에서 떼야 닫는다.
 * 누르자마자 닫으면 손가락을 뗄 때 그 밑에 있던 버튼까지 눌리고, 창 안의 글자를 끌어 고르다 밖에서 떼도 닫힌다.
 */
export function useBackdrop(onClose) {
  const pressed = useRef(false);
  return {
    onPointerDown: (event) => {
      pressed.current = event.target === event.currentTarget;
    },
    onClick: (event) => {
      if (!pressed.current || event.target !== event.currentTarget) return;
      settleInput();
      onClose();
    },
  };
}

/** 지금 누르기 시작한 것을 없던 일로: 그 밑의 것이 눌리지도, 손을 뗄 때 클릭되지도 않는다 */
function swallowPress(press) {
  press.preventDefault();
  press.stopPropagation();
  const over = new AbortController();
  const options = { capture: true, signal: over.signal };
  window.addEventListener("click", (click) => {
    over.abort();
    click.preventDefault();
    click.stopPropagation();
  }, options);
  // 클릭이 되지 않고 끝났으면(끌기 · 오른쪽 버튼) 다음 입력은 건드리지 않는다
  for (const next of ["pointerdown", "pointercancel", "keydown"]) {
    window.addEventListener(next, () => over.abort(), options);
  }
}

/**
 * 누른 자리에 뜨는 메뉴: Esc 와, 바깥을 누르거나 창 크기가 바뀌면 닫는다.
 * onOutside: 바깥을 누르면 onClose 대신 할 일. alone: 바깥을 누르면 닫기만 하고 그 밑의 것은 누르지 않는다
 */
export function useMenuDismiss(boxRef, onClose, { onOutside = onClose, alone = false } = {}) {
  useEscape(() => onClose());
  const leave = useEvent(() => onOutside());
  useEffect(() => {
    const onDown = (event) => {
      if (boxRef.current?.contains(event.target)) return;
      if (alone) swallowPress(event);
      leave();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", leave);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", leave);
    };
  }, [boxRef, leave, alone]);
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
