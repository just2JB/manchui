import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { countAround, layerStack, trapTab } from "./dialogFocus.js";

/** 지금 열린 칸 · 시트들 (Esc · Tab 은 맨 위 하나만) */
const layers = layerStack();

const TABBABLE =
  "a[href], button, input:not([type='hidden']), select, textarea, summary, iframe, [tabindex], [contenteditable]:not([contenteditable='false'])";

/** Tab 으로 갈 수 있는 요소 (문서 순서). 꺼졌거나 숨은 것은 뺀다 */
const tabbables = (box) =>
  [...box.querySelectorAll(TABBABLE)].filter(
    (el) =>
      (el.tabIndex >= 0 || (el.isContentEditable && !el.hasAttribute("tabindex"))) &&
      !el.matches(":disabled") &&
      !el.closest("[inert]") &&
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility !== "hidden",
  );

/** 포커스가 어디에도 없는지 (든 요소가 지워졌을 때 등) */
const isLost = (el) => !el || el === document.body || el === document.documentElement;

const precedes = (el, current) => Boolean(current.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING);

/**
 * 상세 칸 · 시트의 키보드 포커스.
 * - 열면 안으로: autoFocus 로 이미 안이면 그대로, 아니면 [data-autofocus] → 첫 칸
 * - modal 이면 Tab · Shift+Tab 이 안에서만 돈다 (목록을 같이 쓰는 PC 오른쪽 칸은 modal: false)
 * - 닫으면 연 요소로 돌아간다 (포커스가 칸 안에 있었거나 잃었을 때만. 밖에서 다른 걸 쓰고 있으면 두기)
 * - Esc 는 맨 위 칸만 받는다. 확인 창(ManchuiModal)은 Esc 를 먼저 가로채서 뒤 칸이 같이 닫히지 않는다
 * ref 는 배경까지 감싼 바깥 요소에 단다. 늘 그려 둔 화면 안의 시트는 open 으로 열고 닫는다.
 */
export function useDialogFocus(ref, { open = true, modal = true, onEscape } = {}) {
  // 열 때 포커스가 있던 곳. 그리는 동안 잡는다: autoFocus 는 효과보다 먼저 포커스를 안으로 옮겨 버린다.
  // 늘 그려 둔 화면에서 open 으로 여닫는 시트도 열 때마다 새로 잡는다 (닫으면 비운다)
  const [openedFrom, setOpenedFrom] = useState(() => ({ open, el: open ? document.activeElement : null }));
  if (openedFrom.open !== open) setOpenedFrom({ open, el: open ? document.activeElement : null });
  const opener = openedFrom.el;
  const latest = useRef({ modal, onEscape });
  useLayoutEffect(() => {
    latest.current = { modal, onEscape };
  });
  /** 처음 포커스를 둔 곳. 개발 모드(StrictMode)가 효과를 한 번 더 돌려도 같은 곳으로 */
  const start = useRef(null);

  useEffect(() => {
    const box = ref.current;
    if (!open || !box) return undefined;
    const layer = {};
    layers.open(layer);
    let back = box.contains(document.activeElement) ? opener : document.activeElement;
    if (!box.contains(document.activeElement)) {
      const first = box.contains(start.current)
        ? start.current
        : box.querySelector("[data-autofocus]") ?? tabbables(box)[0] ?? box;
      first.focus({ preventScroll: true });
    }
    start.current = box.contains(document.activeElement) ? document.activeElement : null;

    const onKeyDown = (event) => {
      if (!layers.isTop(layer) || event.defaultPrevented) return;
      if (event.key === "Escape") {
        // 한글 조합 중 Esc 는 조합만 끝낸다
        if (event.isComposing || !latest.current.onEscape) return;
        event.preventDefault();
        latest.current.onEscape();
        return;
      }
      if (event.key !== "Tab" || !latest.current.modal || event.altKey || event.ctrlKey || event.metaKey) return;
      const now = document.activeElement;
      const inside = box.contains(now);
      // 확인 창처럼 다른 창에 있으면 그쪽에 맡긴다. 가려진 배경에 있으면(주소창을 거쳐 들어온 경우,
      // PC 에서 연 상세 칸이 창을 줄여 시트가 된 경우 등) 안으로 들인다
      if (!inside && now instanceof Element && now.closest("[role='dialog']")) return;
      const items = tabbables(box);
      const { before, after } = inside ? countAround(items, now, precedes) : { before: 0, after: 0 };
      const to = trapTab({ count: items.length, before, after, backward: event.shiftKey });
      if (to === null) return;
      event.preventDefault();
      items[to].focus();
    };
    // 목록을 같이 쓰는 칸은 밖에서 마지막으로 고른 곳으로 돌아간다 (다른 행의 '상세'를 누른 경우 등)
    const onFocusIn = (event) => {
      const el = event.target;
      if (latest.current.modal || !(el instanceof Element) || box.contains(el) || el.closest("[role='dialog']")) return;
      back = el;
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      layers.close(layer);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      const now = document.activeElement;
      if ((isLost(now) || box.contains(now)) && !isLost(back) && back.isConnected) back.focus({ preventScroll: true });
    };
  }, [open, ref, opener]);
}
