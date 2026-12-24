import { useMemo, useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import { MIN_HOLD_MS } from "../model/formationModel";

const RESIZE_STEP_MS = 50;

/**
 * 카드 오른쪽 끝 손잡이 끌기: 머무는 시간 조절.
 * @returns resizing: 길이를 끄는 중인 카드 번호 (없으면 null) · resize: 손잡이에 다는 것 (늘 같은 것)
 */
export function useHoldResize({ formations, pxPerMs, onStart, onPreview, onEnd }) {
  const dragRef = useRef(null);
  const [resizing, setResizing] = useState(null);

  const down = useEvent((event, index) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { index, startX: event.clientX, startHold: Number(formations[index].holdMs) || MIN_HOLD_MS };
    setResizing(index);
    onStart();
  });
  const move = useEvent((event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const raw = drag.startHold + (event.clientX - drag.startX) / pxPerMs;
    onPreview(drag.index, Math.max(MIN_HOLD_MS, Math.round(raw / RESIZE_STEP_MS) * RESIZE_STEP_MS));
  });
  const up = useEvent((event) => {
    if (!dragRef.current) return;
    event.stopPropagation();
    dragRef.current = null;
    setResizing(null);
    onEnd();
  });

  const resize = useMemo(() => ({ down, move, up }), [down, move, up]);
  return { resizing, resize };
}
