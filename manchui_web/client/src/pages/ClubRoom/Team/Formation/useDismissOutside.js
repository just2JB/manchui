import { useEffect } from "react";

/**
 * active 인 동안 root 안의 다른 곳을 누르면 onDismiss.
 * keep 선택자에 걸리는 곳(무대 · 메뉴 · 떠 있는 창 등)은 그대로 둔다.
 */
export function useDismissOutside(active, { root, keep, onDismiss }) {
  useEffect(() => {
    if (!active) return undefined;
    const onDown = (event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest(root)) return;
      if (target.closest(keep)) return;
      onDismiss();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [active, root, keep, onDismiss]);
}
