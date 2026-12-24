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

const Toggle = ({ icon: Icon, label, title, on, onClick }) => (
  <button type="button" className={`fmToggle${on ? " fmToggle--on" : ""}`} aria-pressed={on} onClick={onClick} title={title}>
    <Icon aria-hidden /> {label}
  </button>
);

/** 무대 위 도구 줄: 보기 바꾸기 · 편집 도우미. view: useViewOptions 의 값 · snap: { on, toggle } */
const StageTools = ({ stage, editMode, view, snap, selection }) => {
  const { toggle } = view;
  return (
    <div className="fmTools" role="toolbar" aria-label="무대 도구">
      <Toggle
        icon={IoCubeOutline}
        label="3D"
        title="사람 모양으로 3D 보기 (끌어서 돌려 보기)"
        on={view.view3d}
        onClick={toggle.view3d}
      />
      <Toggle
        icon={IoLayersOutline}
        label="이전 대형"
        title="모든 인원의 이전 위치와 이동 경로"
        on={view.ghost}
        onClick={toggle.ghost}
      />
      <Toggle
        icon={IoArrowForwardCircleOutline}
        label="다음 대형"
        title="다음 대형 위치와 지금 자리에서 갈 경로 보기"
        on={view.next}
        onClick={toggle.next}
      />
      {editMode ? (
        <>
          <Toggle
            icon={IoGridOutline}
            label="칸에 맞추기"
            title={`${gridOf(stage) / 2}m 간격에 맞추기`}
            on={snap.on}
            onClick={snap.toggle}
          />
          <Toggle
            icon={IoCheckmarkDoneOutline}
            label="다중 선택"
            title="누를 때마다 선택에 더하거나 빼기 (Shift 클릭과 같음)"
            on={selection.adding}
            onClick={selection.toggleAdding}
          />
        </>
      ) : (
        <>
          <Toggle
            icon={IoSwapHorizontalOutline}
            label="좌우 반전"
            title="연습실 거울 앞에서 보듯 좌우를 바꿔 보기"
            on={view.mirrored}
            onClick={toggle.mirrored}
          />
          <Toggle
            icon={IoSwapVerticalOutline}
            label="관객 위로"
            title="관객 자리를 위쪽에 두고 보기"
            on={view.flipped}
            onClick={toggle.flipped}
          />
        </>
      )}
    </div>
  );
};

export default StageTools;
