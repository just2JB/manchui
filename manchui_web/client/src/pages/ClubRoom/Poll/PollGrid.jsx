import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatPollDate, formatPollHour, slotKey } from "./pollUtils";

/*
 * 터치로 칠하기: 손가락을 대자마자 끌면 표 · 화면이 넘어가고, 잠깐 누르고 있다가 끌어야 칠한다.
 * 날짜가 많아 옆으로 넘기려던 손짓이 칸을 칠하지 않게. 짧게 톡 누르면 그 칸만 바뀐다.
 * 마우스 · 펜은 예전처럼 누르자마자 칠한다 (펜은 화면 위에 떠 있을 때 알아채 끌어도 넘어가지 않게 한다).
 */
const HOLD_MS = 300;
/** 누르고 기다리는 동안 이만큼 움직이면 넘기려는 것으로 본다 */
const MOVE_SLOP_PX = 10;
/** 관성으로 넘어가던 표를 멈추려고 댄 손가락은 칸을 바꾸지 않는다 */
const SCROLL_SETTLE_MS = 120;

function rectContains(drag, di, hi) {
  if (!drag) return false;
  const d0 = Math.min(drag.startD, drag.curD);
  const d1 = Math.max(drag.startD, drag.curD);
  const h0 = Math.min(drag.startH, drag.curH);
  const h1 = Math.max(drag.startH, drag.curH);
  return di >= d0 && di <= d1 && hi >= h0 && hi <= h1;
}

function readCellIndex(target) {
  const cell = target?.closest?.("[data-poll-cell]");
  if (!cell) return null;
  const di = Number(cell.dataset.di);
  const hi = Number(cell.dataset.hi);
  if (Number.isNaN(di) || Number.isNaN(hi)) return null;
  return { di, hi };
}

/**
 * 웬투밋식 시간 그리드.
 * - mode="edit": 칸을 누른 채 끌면 사각형 범위가 한 번에 칠해지거나 지워진다 (터치는 잠깐 누른 뒤 끌기)
 * - mode="view": 가능 인원이 많을수록 진하게, 칸을 누르면(PC는 올리면) 명단 표시
 */
const PollGrid = ({
  dates = [],
  hours = [],
  mode = "view",
  selected,
  onCommit,
  heatmap,
  activeSlot,
  onSlotFocus,
  highlightIds = null,
  disabled = false,
  ariaLabel,
}) => {
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  /** 터치로 누르고 기다리는 중: { di, hi, x, y, pointerId, timer } */
  const pressRef = useRef(null);
  const lastScrollAtRef = useRef(0);
  const gridRef = useRef(null);
  // 창에 붙인 핸들러가 늘 지금 값을 읽게 한다. 값이 바뀔 때마다 붙였다 떼면 누르고 있던 손가락이 끊긴다
  const latestRef = useRef({ dates, hours, selected, onCommit });
  useLayoutEffect(() => {
    latestRef.current = { dates, hours, selected, onCommit };
  });

  const isEdit = mode === "edit";
  const editable = isEdit && !disabled;

  const startDrag = useCallback((di, hi, pointerId) => {
    const { dates: dateKeys, hours: hourList, selected: picked } = latestRef.current;
    const key = slotKey(dateKeys[di], hourList[hi]);
    const next = {
      startD: di,
      startH: hi,
      curD: di,
      curH: hi,
      adding: !(picked?.has(key) ?? false),
      pointerId,
    };
    dragRef.current = next;
    setDrag(next);
  }, []);

  /** save 가 false 면 칠하던 것을 버린다 */
  const endDrag = useCallback((save) => {
    const current = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!current || !save) return;
    const { dates: dateKeys, hours: hourList, selected: picked, onCommit: commit } =
      latestRef.current;
    const next = new Set(picked ?? []);
    const d0 = Math.min(current.startD, current.curD);
    const d1 = Math.max(current.startD, current.curD);
    const h0 = Math.min(current.startH, current.curH);
    const h1 = Math.max(current.startH, current.curH);
    for (let di = d0; di <= d1; di += 1) {
      for (let hi = h0; hi <= h1; hi += 1) {
        const key = slotKey(dateKeys[di], hourList[hi]);
        if (current.adding) next.add(key);
        else next.delete(key);
      }
    }
    commit?.(next);
  }, []);

  const cancelPress = useCallback(() => {
    const press = pressRef.current;
    if (!press) return;
    clearTimeout(press.timer);
    pressRef.current = null;
  }, []);

  useEffect(() => {
    if (!editable) return undefined;
    const grid = gridRef.current;

    const handleMove = (event) => {
      const press = pressRef.current;
      if (press?.pointerId === event.pointerId) {
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVE_SLOP_PX) {
          cancelPress();
        }
        return;
      }
      const current = dragRef.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const index = readCellIndex(document.elementFromPoint(event.clientX, event.clientY));
      if (!index || (index.di === current.curD && index.hi === current.curH)) return;
      dragRef.current = { ...current, curD: index.di, curH: index.hi };
      setDrag(dragRef.current);
    };

    const handleUp = (event) => {
      const press = pressRef.current;
      if (press?.pointerId === event.pointerId) {
        // 짧게 톡: 그 칸만 바꾼다
        cancelPress();
        startDrag(press.di, press.hi, press.pointerId);
        endDrag(true);
        return;
      }
      if (dragRef.current?.pointerId === event.pointerId) endDrag(true);
    };

    // 기다리던 손가락은 브라우저가 스크롤로 가져간 것. 칠하던 중이면 보이던 대로 저장
    const handleCancel = (event) => {
      if (pressRef.current?.pointerId === event.pointerId) cancelPress();
      if (dragRef.current?.pointerId === event.pointerId) endDrag(true);
    };

    const handleScroll = () => {
      lastScrollAtRef.current = performance.now();
      cancelPress();
    };

    // 칠하는 동안에는 손가락이 움직여도 표 · 화면이 넘어가지 않게 (passive 가 아니어야 막힌다)
    const holdScroll = (event) => {
      if (dragRef.current && event.cancelable) event.preventDefault();
    };

    // 길게 누를 때 뜨는 메뉴 막기
    const holdMenu = (event) => {
      if (pressRef.current || dragRef.current) event.preventDefault();
    };

    // 두 번째 손가락(확대 · 두 손가락 넘기기)이 닿으면 표 밖이어도: 누르던 것 · 칠하던 것 모두 없던 일로
    const handleOtherFinger = (event) => {
      if (event.pointerType !== "touch" || event.isPrimary) return;
      cancelPress();
      endDrag(false);
    };

    window.addEventListener("pointerdown", handleOtherFinger, true);
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    grid?.addEventListener("touchmove", holdScroll, { passive: false });
    grid?.addEventListener("contextmenu", holdMenu);
    return () => {
      window.removeEventListener("pointerdown", handleOtherFinger, true);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
      document.removeEventListener("scroll", handleScroll, { capture: true });
      grid?.removeEventListener("touchmove", holdScroll);
      grid?.removeEventListener("contextmenu", holdMenu);
      cancelPress();
      endDrag(false);
    };
  }, [editable, cancelPress, startDrag, endDrag]);

  const handlePointerDown = (event, di, hi) => {
    if (!editable) return;
    if (event.pointerType !== "touch") {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      startDrag(di, hi, event.pointerId);
      return;
    }
    // 두 번째 손가락(확대 · 두 손가락 넘기기): 누르던 것 · 칠하던 것 모두 없던 일로, 새로 누르지도 않는다
    if (!event.isPrimary || pressRef.current || dragRef.current) {
      cancelPress();
      endDrag(false);
      return;
    }
    if (performance.now() - lastScrollAtRef.current < SCROLL_SETTLE_MS) return;
    // 터치는 누른 칸에 포인터가 묶이므로 풀어 줘야 이동 칸을 추적할 수 있다
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    const press = { di, hi, x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    press.timer = setTimeout(() => {
      if (pressRef.current !== press) return;
      pressRef.current = null;
      startDrag(di, hi, press.pointerId);
    }, HOLD_MS);
    pressRef.current = press;
  };

  const handleKeyToggle = (event, di, hi) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (isEdit) {
      if (disabled) return;
      const key = slotKey(dates[di], hours[hi]);
      const next = new Set(selected ?? []);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      onCommit?.(next);
    } else {
      onSlotFocus?.({ dateKey: dates[di], hour: hours[hi] });
    }
  };

  const total = heatmap?.total ?? 0;
  const highlightSet = highlightIds ? new Set(highlightIds) : null;

  return (
    <div
      ref={gridRef}
      className={[
        "pollGrid",
        isEdit ? "pollGrid--edit" : "pollGrid--view",
        disabled ? "pollGrid--disabled" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ "--poll-cols": dates.length }}
      role="grid"
      aria-label={ariaLabel}
      onPointerOver={(event) => {
        // 펜은 닿기 전 화면 위에 떠 있을 때 알 수 있다. 펜이면 끌어도 표가 넘어가지 않게 (Poll.css [data-pen])
        if (isEdit) event.currentTarget.toggleAttribute("data-pen", event.pointerType === "pen");
      }}
      onPointerLeave={(event) => {
        if (!isEdit) onSlotFocus?.(null, { fromHover: true });
        // 펜을 치우면 바로 떼어 다음 손가락은 처음부터 표를 넘길 수 있게
        else if (event.pointerType === "pen") event.currentTarget.removeAttribute("data-pen");
      }}
    >
      <div className="pollGrid__corner" aria-hidden />
      {dates.map((dateKey) => {
        const { month, day, week, isWeekend } = formatPollDate(dateKey);
        return (
          <div
            key={dateKey}
            className={`pollGrid__dateHead${isWeekend ? " pollGrid__dateHead--weekend" : ""}`}
            role="columnheader"
          >
            <span className="pollGrid__dateWeek">{week}</span>
            <span className="pollGrid__dateDay">
              {month}/{day}
            </span>
          </div>
        );
      })}

      {hours.map((hour, hi) => (
        <React.Fragment key={hour}>
          <div className="pollGrid__hourLabel" role="rowheader">
            {formatPollHour(hour)}
          </div>
          {dates.map((dateKey, di) => {
            const key = slotKey(dateKey, hour);
            let className = "pollGrid__cell";
            let style;
            let label;

            if (isEdit) {
              const inDrag = rectContains(drag, di, hi);
              const on = inDrag ? drag.adding : (selected?.has(key) ?? false);
              if (on) className += " pollGrid__cell--on";
              if (inDrag) className += " pollGrid__cell--dragging";
              label = `${formatPollDate(dateKey).month}/${formatPollDate(dateKey).day} ${formatPollHour(hour)} ${on ? "가능" : "불가"}`;
            } else {
              const ids = heatmap?.slots.get(key) ?? [];
              const count = highlightSet
                ? ids.filter((id) => highlightSet.has(id)).length
                : ids.length;
              const denom = highlightSet ? highlightSet.size : total;
              const ratio = denom > 0 ? count / denom : 0;
              style = { "--heat": ratio };
              if (count > 0) className += " pollGrid__cell--heat";
              if (denom > 0 && count === denom) className += " pollGrid__cell--all";
              if (
                activeSlot &&
                activeSlot.dateKey === dateKey &&
                activeSlot.hour === hour
              ) {
                className += " pollGrid__cell--active";
              }
              label = `${formatPollDate(dateKey).month}/${formatPollDate(dateKey).day} ${formatPollHour(hour)} ${count}/${denom}명 가능`;
            }
            if (hour % 2 === 0) className += " pollGrid__cell--evenHour";

            return (
              <div
                key={key}
                className={className}
                style={style}
                role="gridcell"
                tabIndex={disabled ? -1 : 0}
                aria-label={label}
                aria-selected={isEdit ? (selected?.has(key) ?? false) : undefined}
                data-poll-cell=""
                data-di={di}
                data-hi={hi}
                onPointerDown={(event) => handlePointerDown(event, di, hi)}
                onPointerEnter={(event) => {
                  if (!isEdit && event.pointerType === "mouse") {
                    onSlotFocus?.({ dateKey, hour }, { fromHover: true });
                  }
                }}
                onClick={() => {
                  if (!isEdit) onSlotFocus?.({ dateKey, hour });
                }}
                onKeyDown={(event) => handleKeyToggle(event, di, hi)}
              />
            );
          })}
        </React.Fragment>
      ))}
      <div className="pollGrid__hourLabel pollGrid__hourLabel--end" aria-hidden>
        {formatPollHour(hours.length ? hours[hours.length - 1] + 1 : 0)}
      </div>
    </div>
  );
};

export default PollGrid;
