import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const SWIPE_MIN_PX = 48;

const CALENDAR_SWIPE_CELL_SELECTOR =
  ".clubHomeCal__cell--interactive, .reservation__day, .teamCalendar__cell";

function isCalendarSwipeCell(target) {
  return (
    target instanceof Element &&
    Boolean(target.closest(CALENDAR_SWIPE_CELL_SELECTOR))
  );
}

function isSwipeBlockedTarget(target) {
  if (!(target instanceof Element)) return false;
  if (isCalendarSwipeCell(target)) return false;
  return Boolean(
    target.closest("button, a, input, select, textarea, label"),
  );
}

export function formatCalendarMonthKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function useCalendarMonthSlide(viewMonth, setViewMonth) {
  const [slideDir, setSlideDir] = useState(null);
  const swipeRef = useRef(null);
  const swipeConsumedRef = useRef(false);
  const docPointerEndRef = useRef(null);

  useEffect(() => {
    return () => {
      const endDocPointer = docPointerEndRef.current;
      if (endDocPointer) {
        document.removeEventListener("pointerup", endDocPointer);
        document.removeEventListener("pointercancel", endDocPointer);
        docPointerEndRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!slideDir) return undefined;
    const id = window.setTimeout(() => setSlideDir(null), 320);
    return () => window.clearTimeout(id);
  }, [viewMonth, slideDir]);

  const navigateToMonth = useCallback(
    (nextMonth) => {
      const target = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1);
      const current = new Date(
        viewMonth.getFullYear(),
        viewMonth.getMonth(),
        1,
      );
      if (target.getTime() === current.getTime()) return;
      setSlideDir(target < current ? "prev" : "next");
      setViewMonth(target);
    },
    [viewMonth, setViewMonth],
  );

  const goPrevMonth = useCallback(() => {
    navigateToMonth(
      new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1),
    );
  }, [navigateToMonth, viewMonth]);

  const goNextMonth = useCallback(() => {
    navigateToMonth(
      new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1),
    );
  }, [navigateToMonth, viewMonth]);

  const goToToday = useCallback(() => {
    navigateToMonth(new Date());
  }, [navigateToMonth]);

  const isViewingTodayMonth = useMemo(() => {
    const now = new Date();
    return (
      viewMonth.getFullYear() === now.getFullYear() &&
      viewMonth.getMonth() === now.getMonth()
    );
  }, [viewMonth]);

  const onSwipeStart = useCallback((clientX, clientY) => {
    // 손가락으로 넘기면 click 이 오지 않는다: 남겨 두면 다음에 누른 날짜를 삼킨다
    swipeConsumedRef.current = false;
    swipeRef.current = { x: clientX, y: clientY };
  }, []);

  const onSwipeEnd = useCallback(
    (clientX, clientY) => {
      const start = swipeRef.current;
      swipeRef.current = null;
      if (!start) return;
      const dx = clientX - start.x;
      const dy = clientY - start.y;
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dy) > Math.abs(dx)) return;
      swipeConsumedRef.current = true;
      if (dx > 0) goPrevMonth();
      else goNextMonth();
    },
    [goPrevMonth, goNextMonth],
  );

  const consumeClickAfterSwipe = useCallback(() => {
    if (!swipeConsumedRef.current) return false;
    swipeConsumedRef.current = false;
    return true;
  }, []);

  const clearDocPointerEnd = useCallback(() => {
    const endDocPointer = docPointerEndRef.current;
    if (!endDocPointer) return;
    document.removeEventListener("pointerup", endDocPointer);
    document.removeEventListener("pointercancel", endDocPointer);
    docPointerEndRef.current = null;
  }, []);

  const attachDocPointerEnd = useCallback(
    (pointerId) => {
      clearDocPointerEnd();
      const endDocPointer = (upEvent) => {
        if (upEvent.pointerId !== pointerId) return;
        clearDocPointerEnd();
        onSwipeEnd(upEvent.clientX, upEvent.clientY);
      };
      docPointerEndRef.current = endDocPointer;
      document.addEventListener("pointerup", endDocPointer);
      document.addEventListener("pointercancel", endDocPointer);
    },
    [clearDocPointerEnd, onSwipeEnd],
  );

  const swipeHandlers = {
    onTouchStart: (e) => {
      if (isSwipeBlockedTarget(e.target)) return;
      const t = e.touches[0];
      if (t) onSwipeStart(t.clientX, t.clientY);
    },
    onTouchEnd: (e) => {
      const t = e.changedTouches[0];
      if (t) onSwipeEnd(t.clientX, t.clientY);
    },
    onPointerDown: (e) => {
      if (e.pointerType === "touch") return;
      if (isSwipeBlockedTarget(e.target)) return;
      onSwipeStart(e.clientX, e.clientY);
      if (isCalendarSwipeCell(e.target)) {
        attachDocPointerEnd(e.pointerId);
        return;
      }
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerUp: (e) => {
      if (e.pointerType === "touch") return;
      if (!swipeRef.current) return;
      clearDocPointerEnd();
      onSwipeEnd(e.clientX, e.clientY);
    },
    onPointerCancel: () => {
      clearDocPointerEnd();
      swipeRef.current = null;
    },
  };

  return {
    slideDir,
    goPrevMonth,
    goNextMonth,
    goToToday,
    isViewingTodayMonth,
    navigateToMonth,
    swipeHandlers,
    consumeClickAfterSwipe,
    monthKey: formatCalendarMonthKey(viewMonth),
  };
}
