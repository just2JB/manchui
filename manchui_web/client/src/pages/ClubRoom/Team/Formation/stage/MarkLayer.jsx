import React, { memo, useRef } from "react";
import { MarkGlyph } from "./MarkGlyph";
import { markObject } from "../model/formationModel";
import { DRAG_THRESHOLD_PX } from "./geometry";

/**
 * 바닥 마킹 · 사물 (무대 위 · 사람 아래).
 * editing: 마킹 편집 중 (끌어서 옮기기, 눌러서 고르기) · pointAt(event): 누른 곳의 무대 저장 좌표
 */
const MarkLayer = ({ marks, layout, editing, selectedId, pointAt, onSelect, onMove }) => {
  const dragRef = useRef(null);
  const { toView, flipped, mirrored } = layout;

  const press = (e, id) => {
    if (!editing || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    onSelect?.(id);
  };
  const move = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      onMove?.(drag.id, null, "start");
    }
    onMove?.(drag.id, pointAt(e), "move");
  };
  const release = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (drag.moved) onMove?.(drag.id, null, "end");
  };

  return (
    <g
      className="fmMarks"
      pointerEvents={editing ? undefined : "none"}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {marks.map((mark) => {
        const p = toView(mark);
        const selected = editing && mark.id === selectedId;
        const obj = markObject(mark);
        return (
          <g
            key={mark.id}
            transform={`translate(${p.x} ${p.y}) rotate(${(mirrored ? -1 : 1) * (mark.rot || 0) + (flipped ? 180 : 0)})`}
            className={`fmMark${selected ? " fmMark--selected" : ""}`}
            onPointerDown={(e) => press(e, mark.id)}
          >
            {editing ? <circle r={0.32} className="fmMark__hit" /> : null}
            {selected ? (
              obj ? (
                <rect
                  x={-obj.w / 2 - 0.08}
                  y={-obj.d / 2 - 0.08}
                  width={obj.w + 0.16}
                  height={obj.d + 0.16}
                  rx={0.08}
                  className="fmMark__ring"
                />
              ) : (
                <circle r={0.3} className="fmMark__ring" />
              )
            ) : null}
            <MarkGlyph shape={mark.shape} color={mark.color} size={mark.size} />
          </g>
        );
      })}
    </g>
  );
};

export default memo(MarkLayer);
