import React from "react";
import { IoAdd, IoContractOutline, IoRemove, IoScanOutline } from "react-icons/io5";
import { t } from "../model/i18n";

/** 무대 확대·축소 · 전체 보기. viewer: useStageView 의 것 */
const StageZoom = ({ viewer, focused, onToggleFocus }) => (
  <div className="fmZoom" data-spot="zoom" role="group" aria-label={t("화면 확대·축소")}>
    <button type="button" className="fmZoom__btn" onClick={() => viewer.zoomBy(1 / 1.25)} aria-label={t("축소")}>
      <IoRemove aria-hidden />
    </button>
    <button type="button" className="fmZoom__value" onClick={viewer.reset} title={t("무대 전체 보기")}>
      {Math.round(viewer.zoom * 100)}%
    </button>
    <button type="button" className="fmZoom__btn" onClick={() => viewer.zoomBy(1.25)} aria-label={t("확대")}>
      <IoAdd aria-hidden />
    </button>
    <button
      type="button"
      className={`fmZoom__btn${focused ? " fmZoom__btn--on" : ""}`}
      data-spot="full"
      onClick={() => {
        viewer.reset();
        onToggleFocus?.();
      }}
      aria-label={focused ? t("원래 화면으로") : t("무대 전체 보기")}
      aria-pressed={onToggleFocus ? focused : undefined}
      title={focused ? t("원래 화면으로 (Esc)") : t("무대 전체 보기: 재생 바 · 옵션을 숨기고 크게")}
    >
      {focused ? <IoContractOutline aria-hidden /> : <IoScanOutline aria-hidden />}
    </button>
  </div>
);

export default StageZoom;
