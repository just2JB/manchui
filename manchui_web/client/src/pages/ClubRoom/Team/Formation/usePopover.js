import { useEffect, useId, useRef, useState } from "react";

const EVENT = "fm:popover-open";

/**
 * 재생 줄 말풍선(배속 · 구간 반복 · 볼륨) 공통: 한 번에 하나만 열리고,
 * 바깥을 누르거나 Esc 를 누르면 닫힌다.
 * @returns {{ open: boolean, setOpen: Function, wrapRef: object }}
 */
export default function usePopover() {
  const id = useId();
  const [open, setOpenState] = useState(false);
  const wrapRef = useRef(null);

  const setOpen = (next) => {
    const value = typeof next === "function" ? next(open) : next;
    // 열 때 다른 말풍선에 알려 닫게 한다
    if (value && !open) window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
    setOpenState(value);
  };

  // 다른 말풍선이 열리면 닫기
  useEffect(() => {
    const onOther = (e) => {
      if (e.detail !== id) setOpenState(false);
    };
    window.addEventListener(EVENT, onOther);
    return () => window.removeEventListener(EVENT, onOther);
  }, [id]);

  // 바깥을 누르거나 Esc 로 닫기
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpenState(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpenState(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, wrapRef };
}
