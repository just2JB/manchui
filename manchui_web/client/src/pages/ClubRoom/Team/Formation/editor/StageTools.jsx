import React from "react";
import {
  IoArrowForwardCircleOutline,
  IoCheckmarkDoneOutline,
  IoCubeOutline,
  IoGridOutline,
  IoLayersOutline,
  IoSwapHorizontalOutline,
  IoSwapVerticalOutline,
} from "react-icons/io5";
import { gridOf } from "../model/formationModel";
import { t } from "../model/i18n";

const Toggle = ({ icon: Icon, label, title, on, spot, onClick }) => (
  <button type="button" className={`fmToggle${on ? " fmToggle--on" : ""}`} data-spot={spot} aria-pressed={on} onClick={onClick} title={title}>
    <Icon aria-hidden /> {label}
  </button>
);

/** 무대 위 도구 줄: 보기 바꾸기 · 편집 도우미. view: useViewOptions 의 값 · snap: { on, toggle } */
const StageTools = ({ stage, editMode, view, snap, selection }) => {
  const { toggle } = view;
  return (
    <div className="fmTools" role="toolbar" aria-label={t("무대 도구")}>
      <Toggle
        icon={IoCubeOutline}
        label="3D"
        title={t("사람 모양으로 3D 보기 (끌어서 돌려 보기)")}
        on={view.view3d}
        spot="view3d"
        onClick={toggle.view3d}
      />
      <Toggle
        icon={IoLayersOutline}
        label={t("이전 대형#보기")}
        title={t("모든 인원의 이전 위치와 이동 경로")}
        on={view.ghost}
        spot="ghost"
        onClick={toggle.ghost}
      />
      <Toggle
        icon={IoArrowForwardCircleOutline}
        label={t("다음 대형#보기")}
        title={t("다음 대형 위치와 지금 자리에서 갈 경로 보기")}
        on={view.next}
        spot="next"
        onClick={toggle.next}
      />
      {editMode ? (
        <>
          <Toggle
            icon={IoGridOutline}
            label={t("칸에 맞추기")}
            title={t("{n}m 간격에 맞추기", { n: gridOf(stage) / 2 })}
            on={snap.on}
            spot="snap"
            onClick={snap.toggle}
          />
          <Toggle
            icon={IoCheckmarkDoneOutline}
            label={t("다중 선택")}
            title={t("누를 때마다 선택에 더하거나 빼기 (Shift 클릭과 같음)")}
            on={selection.adding}
            spot="multi"
            onClick={selection.toggleAdding}
          />
        </>
      ) : (
        <>
          <Toggle
            icon={IoSwapHorizontalOutline}
            label={t("좌우 반전")}
            title={t("연습실 거울 앞에서 보듯 좌우를 바꿔 보기")}
            on={view.mirrored}
            spot="mirror"
            onClick={toggle.mirrored}
          />
          <Toggle
            icon={IoSwapVerticalOutline}
            label={t("관객 위로")}
            title={t("관객 자리를 위쪽에 두고 보기")}
            on={view.flipped}
            spot="stage-audience"
            onClick={toggle.flipped}
          />
        </>
      )}
    </div>
  );
};

export default StageTools;
