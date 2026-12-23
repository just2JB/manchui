import React from "react";
import { IoAdd, IoContractOutline, IoRemove, IoScanOutline } from "react-icons/io5";

/** 무대 확대·축소 · 전체 보기. viewer: useStageView 의 것 */
const StageZoom = ({ viewer, focused, onToggleFocus }) => (
  <div className="fmZoom" role="group" aria-label="화면 확대·축소">
    <button type="button" className="fmZoom__btn" onClick={() => viewer.zoomBy(1 / 1.25)} aria-label="축소">
      <IoRemove aria-hidden />
    </button>
    <button type="button" className="fmZoom__value" onClick={viewer.reset} title="무대 전체 보기">
      {Math.round(viewer.zoom * 100)}%
    </button>
    <button type="button" className="fmZoom__btn" onClick={() => viewer.zoomBy(1.25)} aria-label="확대">
      <IoAdd aria-hidden />
    </button>
    <button
      type="button"
      className={`fmZoom__btn${focused ? " fmZoom__btn--on" : ""}`}
      onClick={() => {
        viewer.reset();
        onToggleFocus?.();
      }}
      aria-label={focused ? "원래 화면으로" : "무대 전체 보기"}
      aria-pressed={onToggleFocus ? focused : undefined}
      title={focused ? "원래 화면으로 (Esc)" : "무대 전체 보기: 재생 바 · 옵션을 숨기고 크게"}
    >
      {focused ? <IoContractOutline aria-hidden /> : <IoScanOutline aria-hidden />}
    </button>
  </div>
);

export default StageZoom;
