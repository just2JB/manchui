import React, { useEffect, useRef, useState } from "react";

/**
 * 폰: 고른 사람 메뉴를 편집기 맨 아래(재생바 · 타임라인 자리)에 덮어 띄우는 칸.
 * 닫힐 때도 마지막 모습을 잠깐 남겨 아래로 내려가며 사라지게 한다 (재생바가 툭 튀어나오지 않게).
 */
const SEL_DOCK_OUT_MS = 180;
const SelDock = ({ open, strip, children }) => {
  const lastRef = useRef(children);
  const [closing, setClosing] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    setClosing(!open);
  }
  useEffect(() => {
    if (open) lastRef.current = children;
  });
  useEffect(() => {
    if (!closing) return undefined;
    const t = window.setTimeout(() => setClosing(false), SEL_DOCK_OUT_MS);
    return () => window.clearTimeout(t);
  }, [closing]);
  if (!open && !closing) return null;
  return (
    <div className={`fmSelDock${strip ? " fmSelDock--strip" : ""}${open ? "" : " fmSelDock--out"}`} inert={!open}>
      {open ? children : lastRef.current}
    </div>
  );
};

export default SelDock;
