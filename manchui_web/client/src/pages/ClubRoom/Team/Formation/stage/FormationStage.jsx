import React, { memo, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useEvent from "../../../../../hooks/useEvent";
import CoachLayer from "./CoachLayer";
import DancerLayer from "./DancerLayer";
import FacingRing, { FacingPanel } from "./FacingRing";
import MarkLayer from "./MarkLayer";
import StageFloor from "./StageFloor";
import StageZoom from "./StageZoom";
import TrailLayer from "./TrailLayer";
import { ringAround } from "./geometry";
import { stageLayout } from "./stageLayout";
import { useBareStage } from "./useBareStage";
import { useStageFrame } from "./useStageFrame";
import { useStageGestures } from "./useStageGestures";
import { useStageView } from "./useStageView";
import { t } from "../model/i18n";

const NO_MARKS = [];

/** 앞뒤 회전 · 좌우 반전을 바꾸면 무대가 실제로 돌거나 뒤집히는 모습을 잠깐 보여 주는 클래스 이름 */
function useOrientClass(flipped, mirrored) {
  const [orient, setOrient] = useState({ flipped, mirrored, anim: null, n: 0 });
  if (orient.flipped !== flipped || orient.mirrored !== mirrored) {
    setOrient({ flipped, mirrored, anim: orient.flipped !== flipped ? "Rot" : "Mir", n: orient.n + 1 });
  }
  return orient.anim ? ` fmStage--anim${orient.anim}${orient.n % 2}` : "";
}

/**
 * 무대 (SVG, 단위 m). 관객은 아래쪽.
 *
 * 바뀌는 때가 다른 것끼리 나눠 그린다: 바닥(무대가 바뀔 때) → 마킹 → 동선(대형이 바뀔 때, 이동 중 띄엄띄엄) →
 * 사람(DOM 을 바로 옮긴다) → 방향 원.
 *
 * frames: 보일 자리 (model/stageFrames.js). 재생 · 이동 중에는 무대를 다시 그리지 않고 점만 옮긴다
 * ghost · curves: 이전 대형 자리와 거기서 오는 동선 · next · nextCurves: 다음 대형 자리와 갈 동선
 * nextFrom: 이동 중이면 출발 자리 · flipped · mirrored: 관객을 위쪽에 두고 보기 · 좌우 반전 (stage/stageLayout.js)
 * drag: 사람 끌어 옮기기 { onStart(ids), onMove({ dx, dy }, grabbedId, ids), onEnd() } · 없으면 못 옮긴다
 * curve: 동선 휘기 { onStart(), onMove(way, id, bend), onEnd(), onReset(way, id), onSplit(way, id) } · 없으면 손잡이 없음
 *   (way "prev" = 앞 대형 → 지금 · "next" = 지금 → 다음. 3D 무대도 같은 약속)
 * 누르기 · 끌기는 stage/useStageGestures.js, 화면 이동 · 확대는 stage/useStageView.js
 */
const FormationStage = (props) => {
  const {
    stage,
    dancers,
    frames,
    ghost = null,
    curves = null,
    next = null,
    nextFrom = null,
    nextCurves = null,
    flipped = false,
    mirrored = false,
    selectedIds,
    drag = null,
    curve = null,
    focused = false,
    onToggleFocus,
    // 확대·축소 버튼을 옮겨 그릴 곳 (모바일 편집 화면은 무대 밖 줄)
    zoomTarget = null,
    markMode = false,
    selectedMarkId = null,
    onMarkSelect,
    onMarkMove,
    facingRing = null,
    facingPanel = null,
  } = props;
  const svgRef = useRef(null);
  const hostRef = useRef(null);

  // 마킹은 바닥과 따로 그린다
  const floor = useBareStage(stage);
  const layout = useMemo(() => stageLayout(floor, flipped, mirrored), [floor, flipped, mirrored]);
  const viewer = useStageView(svgRef, layout);
  const orientClass = useOrientClass(flipped, mirrored);
  const { marquee, armedAt, viewPointAt, pressDancer, openDancerMenu, pressCurve, surface, background } =
    useStageGestures({ ...props, svgRef, viewer, layout });
  const markPointAt = useEvent((event) => layout.toView(viewPointAt(event)));

  // 3D 설정: 고른 사람들 둘레 원
  const ringPositions = useStageFrame(facingRing ? frames : null)?.positions;
  const ring = ringPositions ? ringAround(facingRing.ids, ringPositions) : null;

  const { base } = layout;
  const zoomEl = <StageZoom viewer={viewer} focused={focused} onToggleFocus={onToggleFocus} />;
  return (
    <div className="fmStageView" ref={hostRef}>
      <svg
        ref={svgRef}
        className={`fmStage${markMode ? " fmStage--marking" : ""}${orientClass}`}
        viewBox={viewer.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="application"
        aria-label={t("무대 {width}×{depth}칸", { width: stage.width, depth: stage.depth })}
        {...surface}
      >
        {/* 화면 이동 후에도 빈 곳 어디든 누를 수 있게 넉넉히 깐다 */}
        <rect
          x={base.x - base.w * 10}
          y={base.y - base.h * 10}
          width={base.w * 21}
          height={base.h * 21}
          className="fmStage__hit"
          {...background}
        />
        <StageFloor stage={floor} layout={layout} />
        <MarkLayer
          marks={stage.marks ?? NO_MARKS}
          layout={layout}
          editing={markMode}
          selectedId={selectedMarkId}
          pointAt={markPointAt}
          onSelect={onMarkSelect}
          onMove={onMarkMove}
        />
        {ghost || next ? (
          <TrailLayer
            dancers={dancers}
            frames={frames}
            layout={layout}
            selectedIds={selectedIds}
            ghost={ghost}
            curves={curves}
            next={next}
            nextFrom={nextFrom}
            nextCurves={nextCurves}
            onBend={curve ? pressCurve : null}
          />
        ) : null}

        {armedAt ? <circle cx={armedAt.x} cy={armedAt.y} r={0.4} className="fmStage__armed" pointerEvents="none" /> : null}
        {marquee ? (
          <rect
            x={marquee.x}
            y={marquee.y}
            width={marquee.w}
            height={marquee.h}
            className="fmStage__marquee"
            pointerEvents="none"
          />
        ) : null}

        <DancerLayer
          dancers={dancers}
          frames={frames}
          layout={layout}
          selectedIds={selectedIds}
          draggable={Boolean(drag)}
          onPress={pressDancer}
          onMenu={openDancerMenu}
        />
        {ring ? (
          <FacingRing
            ring={ring}
            facing={facingRing.facing}
            layout={layout}
            viewPointAt={viewPointAt}
            onRotate={facingRing.onRotate}
          />
        ) : null}
      </svg>
      <CoachLayer
        hostRef={hostRef}
        svgRef={svgRef}
        viewer={viewer}
        layout={layout}
        stage={floor}
        dancers={dancers}
        frames={frames}
        gripped={Boolean(armedAt || marquee)}
      />
      {ring && facingPanel ? (
        <FacingPanel ring={ring} layout={layout} svgRef={svgRef} hostRef={hostRef}>
          {facingPanel}
        </FacingPanel>
      ) : null}
      {zoomTarget ? createPortal(zoomEl, zoomTarget) : zoomEl}
    </div>
  );
};

export default memo(FormationStage);
