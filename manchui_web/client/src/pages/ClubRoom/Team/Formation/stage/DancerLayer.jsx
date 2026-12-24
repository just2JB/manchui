import React, { memo, useCallback, useLayoutEffect, useState } from "react";
import { DANCER_RADIUS } from "../model/formationModel";
import DancerBody from "./DancerBody";
import { useFrameValue } from "./useStageFrame";

/**
 * 무대 위 사람들. 생김새(이름 · 색 · 고름)가 바뀔 때만 다시 그리고,
 * 자리는 frames 를 직접 구독해 DOM 에 바로 적는다 (재생 중에는 프레임마다 바뀐다).
 * onPress(event, id) · onMenu(event, id): 누르기 · 오른쪽 클릭. 늘 같은 함수여야 한다
 */
const DancerLayer = ({ dancers, frames, layout, selectedIds, draggable, onPress, onMenu }) => {
  // 사람 id → { el, x, y } (x, y: 마지막으로 놓은 화면 자리)
  const [spots] = useState(() => new Map());
  const { toView, viewDir, center } = layout;

  useLayoutEffect(() => {
    const place = () => {
      const { positions } = frames.get();
      spots.forEach((spot, id) => {
        const { x, y } = toView(positions[id] ?? center);
        if (x === spot.x && y === spot.y) return;
        spot.x = x;
        spot.y = y;
        spot.el.style.transform = `translate(${x}px, ${y}px)`;
      });
    };
    place();
    return frames.subscribe(place);
  }, [dancers, frames, toView, center, spots]);

  return dancers.map((dancer, index) => {
    const selected = selectedIds.has(dancer.id);
    return (
      <DancerDot
        key={dancer.id}
        id={dancer.id}
        spots={spots}
        index={index}
        color={dancer.color}
        name={dancer.name}
        // 고른 사람만 보는 쪽 · 몸 높이를 보인다
        pose={selected ? frames : null}
        viewDir={viewDir}
        draggable={draggable}
        onPress={onPress}
        onMenu={onMenu}
      />
    );
  });
};

const DancerDot = memo(({ id, spots, index, color, name, pose, viewDir, draggable, onPress, onMenu }) => {
  const bind = useCallback(
    (el) => {
      spots.set(id, { el, x: null, y: null });
      return () => spots.delete(id);
    },
    [id, spots],
  );
  return (
    <g
      ref={bind}
      className={`fmDancer${pose ? " fmDancer--selected" : ""}${draggable ? " fmDancer--draggable" : ""}`}
      onPointerDown={(e) => onPress(e, id)}
      onContextMenu={(e) => onMenu(e, id)}
    >
      <circle r={DANCER_RADIUS * 1.6} className="fmDancer__hit" />
      {pose ? <circle r={DANCER_RADIUS + 0.07} className="fmDancer__ring" /> : null}
      <DancerBody index={index} color={color} name={name} />
      {pose ? <DancerPose id={id} frames={pose} viewDir={viewDir} /> : null}
    </g>
  );
});
DancerDot.displayName = "DancerDot";

/** 보는 쪽 화살표 + 오른쪽에 세로로 몸 높이 점 4개, 위부터 채움 (서기 1 · 숙이기 2 · 앉기 3 · 눕기 4개 채움) */
const DancerPose = ({ id, frames, viewDir }) => {
  const facing = useFrameValue(frames, (f) => Math.round(f.positions[id]?.facing ?? 0));
  const level = useFrameValue(frames, (f) => Math.round(f.positions[id]?.level ?? 0));
  const d = viewDir(facing);
  const n = { x: -d.y, y: d.x };
  const r0 = DANCER_RADIUS + 0.06;
  const r1 = DANCER_RADIUS + 0.22;
  return (
    <g className="fmDancer__pose" aria-hidden="true">
      <polygon
        className="fmDancer__arrow"
        points={`${d.x * r1},${d.y * r1} ${d.x * r0 + n.x * 0.1},${d.y * r0 + n.y * 0.1} ${d.x * r0 - n.x * 0.1},${d.y * r0 - n.y * 0.1}`}
      />
      {[0, 1, 2, 3].map((k) => (
        <circle
          key={k}
          className={`fmDancer__lvl${k <= level ? " fmDancer__lvl--on" : ""}`}
          cx={DANCER_RADIUS + 0.3}
          cy={(k - 1.5) * 0.13}
          r={0.045}
        />
      ))}
    </g>
  );
};

export default memo(DancerLayer);
