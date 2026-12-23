import { useMemo, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE_PX = 8;
/** 순서를 바꾸며 끌 때 가장자리에 닿으면 저절로 스크롤 */
const EDGE_SCROLL_PX = 48;
const EDGE_SCROLL_STEP = 14;

/**
 * 대형 카드 누르기: 누르면 그 대형으로, 꾹 눌러 끌면 순서 바꾸기, 꾹 눌렀다 떼거나 우클릭하면 메뉴.
 * @returns reorder: 옮기는 중이면 { from, to, dx(내용 기준 이동 px) } · press: 카드에 다는 손잡이 (늘 같은 것)
 */
export function useCardPress({ scrollRef, pressRef, times, pxPerMs, halfWidth, canEdit, onSelect, onReorder, onMenu }) {
  const [reorder, setReorder] = useState(null);

  /** 화면 clientX 에 놓으면 몇 번째가 되는지 */
  const dropIndexAt = (clientX, from) => {
    const el = scrollRef.current;
    const x = clientX - el.getBoundingClientRect().left + el.scrollLeft - halfWidth;
    return times.filter((t, i) => i !== from && x > ((t.start + t.end) / 2) * pxPerMs).length;
  };

  const clear = () => {
    window.clearTimeout(pressRef.current?.timer);
    pressRef.current = null;
  };

  const down = useEvent((event, index) => {
    if (event.button !== 0) return;
    const target = event.currentTarget;
    const press = {
      index,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      armed: false,
      dragged: false,
      timer: null,
    };
    press.timer = window.setTimeout(() => {
      if (pressRef.current !== press) return;
      press.armed = true;
      press.armScroll = scrollRef.current?.scrollLeft ?? 0;
      navigator.vibrate?.(12);
      target.setPointerCapture?.(press.pointerId);
      setReorder({ from: index, to: index, dx: 0 });
    }, LONG_PRESS_MS);
    pressRef.current = press;
  });

  const move = useEvent((event) => {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    if (!press.armed) {
      // 꾹 누르기 전에 움직이면 스크롤로 본다
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) clear();
      return;
    }
    if (!canEdit) return;
    if (Math.abs(dx) > MOVE_TOLERANCE_PX) press.dragged = true;
    // 가장자리에 닿으면 타임라인을 밀어 준다
    const el = scrollRef.current;
    const rect = el.getBoundingClientRect();
    if (event.clientX < rect.left + EDGE_SCROLL_PX) el.scrollLeft -= EDGE_SCROLL_STEP;
    else if (event.clientX > rect.right - EDGE_SCROLL_PX) el.scrollLeft += EDGE_SCROLL_STEP;
    setReorder({
      from: press.index,
      to: dropIndexAt(event.clientX, press.index),
      dx: dx + (el.scrollLeft - press.armScroll),
    });
  });

  const up = useEvent((event) => {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    clear();
    setReorder(null);
    if (!press.armed) {
      onSelect(press.index);
    } else if (canEdit && press.dragged) {
      const to = dropIndexAt(event.clientX, press.index);
      if (to !== press.index) onReorder(press.index, to);
    } else if (canEdit) {
      onMenu({ index: press.index, x: event.clientX, y: event.clientY });
    }
  });

  const cancel = useEvent(() => {
    clear();
    setReorder(null);
  });

  const context = useEvent((event, index) => {
    event.preventDefault();
    if (pressRef.current?.armed) return; // 꾹 누르기로 이미 처리 중
    clear();
    if (canEdit) onMenu({ index, x: event.clientX, y: event.clientY });
  });

  const press = useMemo(() => ({ down, move, up, cancel, context }), [down, move, up, cancel, context]);
  return { reorder, press };
}
