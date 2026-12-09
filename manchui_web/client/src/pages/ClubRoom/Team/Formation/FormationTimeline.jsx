import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoAdd, IoCopyOutline, IoTrashOutline } from "react-icons/io5";
import {
  MIN_HOLD_MS,
  NAME_MAX,
  formationLabel,
  formationTimes,
  formatTime,
  moveFormation,
} from "./formationModel";

/**
 * 대형 타임라인 (가로 스크롤).
 *
 * - 가운데 세로선이 지금 시간. 스크롤하면 시간이 움직이고 무대가 그 순간 모습으로 바뀐다.
 * - 카드 너비 = 머무는 시간, 카드 사이 빗금 = 이동 시간.
 * - 카드 누르기: 그 대형으로 이동 / 꾹 눌러 끌기: 순서 바꾸기
 * - 꾹 눌렀다 떼기·우클릭: 메뉴 (바로 뒤에 복사 · 지우기)
 * - 카드 오른쪽 끝 손잡이 끌기: 머무는 시간 조절
 */
export const PX_PER_MS = 0.04; // 1초 = 40px
const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE_PX = 8;
const RESIZE_STEP_MS = 50;
/** 순서를 바꾸며 끌 때 가장자리에 닿으면 저절로 스크롤 */
const EDGE_SCROLL_PX = 48;
const EDGE_SCROLL_STEP = 14;

const FormationThumb = ({ stage, dancers, positions }) => (
  <svg
    className="fmTl__thumb"
    viewBox={`0 0 ${stage.width} ${stage.depth}`}
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    <rect x={0} y={0} width={stage.width} height={stage.depth} className="fmTl__thumbFloor" />
    {dancers.map((dancer) => {
      const p = positions[dancer.id];
      if (!p) return null;
      return (
        <circle
          key={dancer.id}
          cx={p.x}
          cy={p.y}
          r={Math.max(stage.width, stage.depth) * 0.035}
          fill={dancer.color}
        />
      );
    })}
  </svg>
);

const FormationTimeline = ({
  doc,
  timeMs,
  durationMs,
  activeIndex,
  canEdit,
  maxReached,
  onScrub,
  onSelect,
  onReorder,
  onDuplicate,
  onDelete,
  onRename,
  onAdd,
  onHoldPreviewStart,
  onHoldPreview,
  onHoldPreviewEnd,
}) => {
  const scrollRef = useRef(null);
  const programmaticLeftRef = useRef(null);
  const pressRef = useRef(null);
  const [halfWidth, setHalfWidth] = useState(0);
  const [reorder, setReorder] = useState(null); // { from, to, dx(내용 기준 이동 px) }
  const [menu, setMenu] = useState(null); // { index, x, y }
  // 메뉴에서 고치는 중인 대형 이름. 메뉴가 닫힐 때 한 번만 반영한다 (Esc 는 취소)
  const nameDraftRef = useRef(null); // { index, value }
  const onRenameRef = useRef(onRename);
  onRenameRef.current = onRename;
  const closeMenu = useCallback((save = true) => {
    const draft = nameDraftRef.current;
    nameDraftRef.current = null;
    if (save && draft) onRenameRef.current(draft.index, draft.value);
    setMenu(null);
  }, []);

  const times = formationTimes(doc);
  const contentWidth = Math.max(durationMs, 1000) * PX_PER_MS;

  // 앞뒤 여백 = 화면 반 폭 → 시간 0 과 끝이 가운데 선까지 온다
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const update = () => setHalfWidth(Math.round(el.clientWidth / 2));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // 시간이 바뀌면(재생·대형 고르기) 스크롤을 맞춘다. 사용자가 스크롤한 값과 구분해 둔다
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const left = timeMs * PX_PER_MS;
    if (Math.abs(el.scrollLeft - left) > 1) {
      programmaticLeftRef.current = left;
      el.scrollLeft = left;
    }
  }, [timeMs, halfWidth]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const expected = programmaticLeftRef.current;
    if (expected != null && Math.abs(el.scrollLeft - expected) <= 1.5) {
      programmaticLeftRef.current = null;
      return;
    }
    programmaticLeftRef.current = null;
    onScrub(Math.max(0, el.scrollLeft / PX_PER_MS));
  };

  // 세로 휠 → 가로 스크롤, 꾹 눌러 끄는 중에는 터치 스크롤 막기
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    };
    const onTouchMove = (event) => {
      if (pressRef.current?.armed) event.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  /* ───────── 카드: 누르기 / 꾹 누르기 / 끌어서 순서 바꾸기 ───────── */
  const dropIndexAt = useCallback(
    (clientX, from) => {
      const el = scrollRef.current;
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left + el.scrollLeft - halfWidth;
      let to = 0;
      times.forEach((t, i) => {
        if (i === from) return;
        const center = ((t.start + t.end) / 2) * PX_PER_MS;
        if (x > center) to += 1;
      });
      return to;
    },
    [times, halfWidth],
  );

  const clearPress = () => {
    const press = pressRef.current;
    if (press?.timer) window.clearTimeout(press.timer);
    pressRef.current = null;
  };

  const handleCardPointerDown = (event, index) => {
    if (event.button !== 0) return;
    const target = event.currentTarget;
    const press = {
      index,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      armed: false,
      dragged: false,
      cancelled: false,
      timer: null,
    };
    press.timer = window.setTimeout(() => {
      if (pressRef.current !== press || press.cancelled) return;
      press.armed = true;
      press.armScroll = scrollRef.current?.scrollLeft ?? 0;
      navigator.vibrate?.(12);
      target.setPointerCapture?.(press.pointerId);
      setReorder({ from: index, to: index, dx: 0 });
    }, LONG_PRESS_MS);
    pressRef.current = press;
  };

  const handleCardPointerMove = (event) => {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    if (!press.armed) {
      // 꾹 누르기 전에 움직이면 스크롤로 본다
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) {
        press.cancelled = true;
        clearPress();
      }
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
  };

  const handleCardPointerUp = (event) => {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    clearPress();
    setReorder(null);
    if (!press.armed) {
      if (!press.cancelled) onSelect(press.index);
      return;
    }
    if (press.dragged && canEdit) {
      const to = dropIndexAt(event.clientX, press.index);
      if (to !== press.index) onReorder(press.index, to);
      return;
    }
    if (canEdit) setMenu({ index: press.index, x: event.clientX, y: event.clientY });
  };

  const handleCardPointerCancel = () => {
    clearPress();
    setReorder(null);
  };

  const handleContextMenu = (event, index) => {
    event.preventDefault();
    if (pressRef.current?.armed) return; // 꾹 누르기로 이미 처리 중
    clearPress();
    if (canEdit) setMenu({ index, x: event.clientX, y: event.clientY });
  };

  // 메뉴 닫기: 바깥 누르기 · Esc · 스크롤
  useEffect(() => {
    if (!menu) return undefined;
    const close = () => closeMenu(true);
    const onKey = (e) => e.key === "Escape" && closeMenu(false);
    const onDown = (e) => {
      if (!e.target.closest?.(".fmMenu")) close();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
    };
  }, [menu, closeMenu]);

  /* ───────── 머무는 시간 손잡이 ───────── */
  const resizeRef = useRef(null);
  const handleResizeDown = (event, index) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeRef.current = {
      index,
      startX: event.clientX,
      startHold: Number(doc.formations[index].holdMs) || MIN_HOLD_MS,
    };
    onHoldPreviewStart();
  };
  const handleResizeMove = (event) => {
    const r = resizeRef.current;
    if (!r) return;
    const raw = r.startHold + (event.clientX - r.startX) / PX_PER_MS;
    const snapped = Math.max(MIN_HOLD_MS, Math.round(raw / RESIZE_STEP_MS) * RESIZE_STEP_MS);
    onHoldPreview(r.index, snapped);
  };
  const handleResizeUp = (event) => {
    if (!resizeRef.current) return;
    event.stopPropagation();
    resizeRef.current = null;
    onHoldPreviewEnd();
  };

  // 눈금: 1초마다, 5초마다 시간 표시
  const ticks = [];
  const totalSec = Math.ceil(contentWidth / PX_PER_MS / 1000);
  for (let s = 0; s <= totalSec; s += 1) {
    ticks.push(
      <span
        key={s}
        className={`fmTl__tick${s % 5 === 0 ? " fmTl__tick--major" : ""}`}
        style={{ left: s * 1000 * PX_PER_MS }}
      >
        {s % 5 === 0 ? formatTime(s * 1000).replace(/\.0$/, "") : null}
      </span>,
    );
  }

  const menuFormation = menu ? doc.formations[menu.index] : null;

  // 순서를 바꾸는 중이면 나머지 카드는 바뀔 순서대로 미리 자리를 옮겨 보여 준다
  const preview = (() => {
    if (!reorder) return null;
    const moved = moveFormation(doc, reorder.from, reorder.to);
    const previewTimes = formationTimes(moved);
    const byId = new Map(moved.formations.map((f, i) => [f.id, { index: i, time: previewTimes[i] }]));
    return { byId, slot: byId.get(doc.formations[reorder.from].id) };
  })();

  return (
    <div className={`fmTl${reorder ? " fmTl--reordering" : ""}`}>
      <div className="fmTl__scroll" ref={scrollRef} onScroll={handleScroll}>
        <div
          className="fmTl__content"
          style={{ width: contentWidth + halfWidth * 2, paddingLeft: halfWidth }}
        >
          <div className="fmTl__ruler" style={{ width: contentWidth }}>
            {ticks}
          </div>
          <div className="fmTl__track" style={{ width: contentWidth }}>
            {preview ? (
              <div
                className="fmTl__slot"
                style={{
                  left: preview.slot.time.start * PX_PER_MS,
                  width: Math.max(2, (preview.slot.time.end - preview.slot.time.start) * PX_PER_MS),
                }}
                aria-hidden="true"
              />
            ) : null}
            {doc.formations.map((formation, index) => {
              const placed = preview ? preview.byId.get(formation.id) : null;
              const t = placed ? placed.time : times[index];
              const shownIndex = placed ? placed.index : index;
              const dragging = reorder?.from === index;
              // 끄는 카드는 손가락을 따라가고, 나머지는 새 순서 자리로
              const left = dragging ? times[index].start * PX_PER_MS + reorder.dx : t.start * PX_PER_MS;
              const width = Math.max(2, (t.end - t.start) * PX_PER_MS);
              return (
                <React.Fragment key={formation.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`${formationLabel(formation, index)}, ${formatTime(t.start)}부터`}
                    aria-current={index === activeIndex ? "true" : undefined}
                    className={[
                      "fmTl__card",
                      index === activeIndex && "fmTl__card--active",
                      dragging && "fmTl__card--dragging",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={{
                      left,
                      width,
                      transform: dragging ? "translateY(-6px) scale(1.04)" : undefined,
                    }}
                    onPointerDown={(e) => handleCardPointerDown(e, index)}
                    onPointerMove={handleCardPointerMove}
                    onPointerUp={handleCardPointerUp}
                    onPointerCancel={handleCardPointerCancel}
                    onContextMenu={(e) => handleContextMenu(e, index)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(index);
                      }
                    }}
                  >
                    {shownIndex > 0 ? (
                      <span
                        className="fmTl__arrive"
                        style={{ width: (t.arrive - t.start) * PX_PER_MS }}
                        aria-hidden="true"
                      />
                    ) : null}
                    {width >= 56 ? (
                      <FormationThumb stage={doc.stage} dancers={doc.dancers} positions={formation.positions} />
                    ) : null}
                    <span className="fmTl__label">
                      <span className="fmTl__num">{shownIndex + 1}</span>
                      {width >= 64 ? (
                        <span className="fmTl__name">{formationLabel(formation, index)}</span>
                      ) : null}
                    </span>
                    {dragging ? (
                      <span className="fmTl__badge">
                        {reorder.to === reorder.from ? "그대로" : `→ ${reorder.to + 1}번째`}
                      </span>
                    ) : null}
                    {canEdit && !reorder ? (
                      <span
                        className="fmTl__handle"
                        aria-hidden="true"
                        title="끌어서 머무는 시간 바꾸기"
                        onPointerDown={(e) => handleResizeDown(e, index)}
                        onPointerMove={handleResizeMove}
                        onPointerUp={handleResizeUp}
                        onPointerCancel={handleResizeUp}
                      />
                    ) : null}
                  </div>
                </React.Fragment>
              );
            })}
            {canEdit ? (
              <button
                type="button"
                className="fmTl__add"
                style={{ left: (times[times.length - 1]?.end ?? 0) * PX_PER_MS + 8 }}
                onClick={onAdd}
                disabled={maxReached}
                aria-label="마지막 대형을 복사해서 대형 추가"
                title="대형 추가"
              >
                <IoAdd aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <div className="fmTl__playhead" aria-hidden="true" />

      {menu && menuFormation
        ? createPortal(
            <div
              className="fmMenu"
              role="menu"
              style={{
                left: Math.min(menu.x, window.innerWidth - 200),
                top: Math.max(8, menu.y - 150),
              }}
            >
              <input
                className="fmMenu__name"
                defaultValue={menuFormation.name}
                placeholder={`대형 ${menu.index + 1}`}
                maxLength={NAME_MAX}
                aria-label="대형 이름"
                onChange={(e) => {
                  const value = e.target.value.trim();
                  nameDraftRef.current =
                    value !== menuFormation.name ? { index: menu.index, value } : null;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") closeMenu(true);
                }}
              />
              <button
                type="button"
                role="menuitem"
                className="fmMenu__item"
                disabled={maxReached}
                onClick={() => {
                  // 고치던 이름은 복사와 한 번에 반영한다 (따로 반영하면 복사가 옛 이름을 씀)
                  const draft = nameDraftRef.current;
                  closeMenu(false);
                  onDuplicate(menu.index, draft?.value);
                }}
              >
                <IoCopyOutline aria-hidden /> 바로 뒤에 복사
              </button>
              <button
                type="button"
                role="menuitem"
                className="fmMenu__item fmMenu__item--danger"
                disabled={doc.formations.length <= 1}
                onClick={() => {
                  closeMenu(false);
                  onDelete(menu.index);
                }}
              >
                <IoTrashOutline aria-hidden /> 지우기
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};

export default FormationTimeline;
