import React from "react";
import FormationStage from "../stage/FormationStage";
import Formation3DBoundary from "../stage3d/Formation3DBoundary";

const Formation3D = React.lazy(() => import("../stage3d/Formation3D"));

/**
 * 무대: 평면 또는 3D.
 * onSelect: 평면에서 고른 사람들 (Set) · onSelectArea: 3D 에서 영역으로 고르기 (없으면 못 한다)
 * drag · curve: 사람 끌기 · 동선 휘기 (useDancerMoves). 없으면 못 고친다 · facingRing · facingPanel: 3D 설정
 * 나머지(flat)는 평면 무대에만 쓰인다
 */
const StagePane = ({ doc, now, view, selection, onSelect, onSelectArea, drag, curve, facingRing, facingPanel, ...flat }) => {
  const both = {
    stage: doc.stage,
    dancers: doc.dancers,
    frames: now.frames,
    ...now.trails,
    selectedIds: selection.ids,
    drag,
    curve,
    facingRing,
    facingPanel,
  };
  if (!view.view3d) return <FormationStage {...both} {...flat} flipped={view.flipped} onSelectionChange={onSelect} />;
  return (
    <Formation3DBoundary>
      <Formation3D {...both} onSelect={selection.pick} onSelectArea={onSelectArea} />
    </Formation3DBoundary>
  );
};

export default StagePane;
