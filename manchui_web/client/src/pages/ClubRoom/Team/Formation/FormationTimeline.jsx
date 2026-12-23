import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoAdd, IoCopyOutline, IoPlaySkipForward, IoRemove, IoTrashOutline } from "react-icons/io5";
import {
  MIN_HOLD_MS,
  NAME_MAX,
  formationLabel,
  formationTimes,
  formatTime,
  gridCount,
  gridIndexAt,
  gridTime,
  moveFormation, stageFloor } from "./formationModel";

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
/** 타임라인 확대·축소 범위 (1초 = 8px ~ 240px) */
const ZOOM_MIN = 0.008;
/** 대형 카드 사이 틈 (px) */
const CARD_GAP = 4;
const ZOOM_MAX = 0.24;
const ZOOM_STEP = 1.4;
const ZOOM_STORAGE_KEY = "manchui.formation.timelineZoom";
const TICK_STEPS_SEC = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];

const clampZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(z) || PX_PER_MS));

function readTimelineZoom() {
  try {
    const raw = window.localStorage.getItem(ZOOM_STORAGE_KEY);
    return raw == null ? PX_PER_MS : clampZoom(raw);
  } catch {
    return PX_PER_MS;
  }
}
const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE_PX = 8;
const RESIZE_STEP_MS = 50;
/** 순서를 바꾸며 끌 때 가장자리에 닿으면 저절로 스크롤 */
const EDGE_SCROLL_PX = 48;
const EDGE_SCROLL_STEP = 14;

const FormationThumb = ({ stage, dancers, positions }) => {
  const floor = stageFloor(stage);
  return (
  <svg
    className="fmTl__thumb"
    viewBox={floor.viewBox}
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    {floor.front ? (
      <rect x={floor.front.x} y={floor.front.y} width={floor.front.w} height={floor.front.h} className="fmThumbFront" />
    ) : null}
    <polygon points={floor.outline} className="fmTl__thumbFloor" />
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
};

const FormationTimeline = ({
  doc,
  timeMs,
  durationMs,
  loop,
  activeIndex,
  canEdit,
  maxReached,
  onScrub,
  onSelect,
  onReorder,
  onDuplicate,
  onDelete,
  onRename,
  commentCounts,
  onAdd,
  onHoldPreviewStart,
  onHoldPreview,
  onHoldPreviewEnd,
  tempoMarks = null,
  beatGrid = null,
}) => {
  const scrollRef = useRef(null);
  const programmaticLeftRef = useRef(null);
  const [pxPerMs, setPxPerMs] = useState(readTimelineZoom);
  const zoomRef = useRef(pxPerMs);
  const zoomTo = useCallback((value) => {
    const next = clampZoom(value);
    zoomRef.current = next;
    setPxPerMs(next);
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(next));
    } catch {
      // 저장 못 해도 이번 화면에서는 그대로
    }
  }, []);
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
  const lastEndMs = times[times.length - 1]?.end ?? 0;
  const contentWidth = Math.max(durationMs, 1000) * pxPerMs;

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
    const left = timeMs * pxPerMs;
    if (Math.abs(el.scrollLeft - left) > 1) {
      programmaticLeftRef.current = left;
      el.scrollLeft = left;
    }
  }, [timeMs, halfWidth, pxPerMs]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    // 숨겨질 때(display: none) 브라우저가 스크롤을 0으로 돌리는 것은 사용자가 끈 게 아니다 → 첫 대형으로 튀지 않게
    if (el.clientWidth === 0) return;
    const expected = programmaticLeftRef.current;
    if (expected != null && Math.abs(el.scrollLeft - expected) <= 1.5) {
      programmaticLeftRef.current = null;
      return;
    }
    programmaticLeftRef.current = null;
    onScrub(Math.max(0, el.scrollLeft / pxPerMs));
  };

  // 세로 휠 → 가로 스크롤, 꾹 눌러 끄는 중에는 터치 스크롤 막기
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      // Ctrl+휠 · 트랙패드 핀치: 확대·축소 (재생 위치는 가운데에 그대로)
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : 1;
        zoomTo(zoomRef.current * Math.exp(-event.deltaY * unit * 0.01));
        return;
      }
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    };
    // 두 손가락 벌리기·모으기: 확대·축소
    let pinch = null;
    const spread = (touches) => Math.max(1, Math.abs(touches[0].clientX - touches[1].clientX));
    const onTouchStart = (event) => {
      if (event.touches.length === 2) pinch = { dist: spread(event.touches), zoom: zoomRef.current };
    };
    const onTouchMove = (event) => {
      if (pinch && event.touches.length === 2) {
        event.preventDefault();
        zoomTo((pinch.zoom * spread(event.touches)) / pinch.dist);
        return;
      }
      if (pressRef.current?.armed) event.preventDefault();
    };
    const onTouchEnd = (event) => {
      if (event.touches.length < 2) pinch = null;
    };
    // 마우스로 끌어서 재생 위치 옮기기 (터치에서 밀어 넘기는 것처럼)
    let pan = null;
    const onMouseMove = (event) => {
      if (!pan) return;
      // 꾹 눌러 대형 순서 바꾸기가 시작되면 끌기는 그만
      if (pressRef.current?.armed) {
        pan = null;
        return;
      }
      const dx = event.clientX - pan.x;
      if (!pan.moved && Math.abs(dx) < 4) return;
      pan.moved = true;
      el.scrollLeft = pan.scroll - dx;
    };
    const onMouseUp = () => {
      if (pan?.moved) {
        // 끌고 난 뒤 따라오는 클릭(대형 고르기)은 무시
        const swallow = (e) => {
          e.stopPropagation();
          e.preventDefault();
        };
        el.addEventListener("click", swallow, { capture: true, once: true });
        window.setTimeout(() => el.removeEventListener("click", swallow, { capture: true }), 0);
      }
      pan = null;
      el.classList.remove("fmTl__scroll--panning");
      window.removeEventListener("pointermove", onMouseMove);
      window.removeEventListener("pointerup", onMouseUp);
    };
    const onMouseDown = (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (event.target.closest?.(".fmTl__handle, button:not(.fmTl__card), input")) return;
      pan = { x: event.clientX, scroll: el.scrollLeft, moved: false };
      el.classList.add("fmTl__scroll--panning");
      window.addEventListener("pointermove", onMouseMove);
      window.addEventListener("pointerup", onMouseUp);
    };
    el.addEventListener("pointerdown", onMouseDown);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onMouseDown);
      onMouseUp();
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [zoomTo]);

  /* ───────── 카드: 누르기 / 꾹 누르기 / 끌어서 순서 바꾸기 ───────── */
  const dropIndexAt = useCallback(
    (clientX, from) => {
      const el = scrollRef.current;
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left + el.scrollLeft - halfWidth;
      let to = 0;
      times.forEach((t, i) => {
        if (i === from) return;
        const center = ((t.start + t.end) / 2) * pxPerMs;
        if (x > center) to += 1;
      });
      return to;
    },
    [times, halfWidth, pxPerMs],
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
  const [resizingIndex, setResizingIndex] = useState(null); // 길이를 끄는 중인 카드 (몇 초인지 띄운다)
  const handleResizeDown = (event, index) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeRef.current = {
      index,
      startX: event.clientX,
      startHold: Number(doc.formations[index].holdMs) || MIN_HOLD_MS,
    };
    setResizingIndex(index);
    onHoldPreviewStart();
  };
  const handleResizeMove = (event) => {
    const r = resizeRef.current;
    if (!r) return;
    const raw = r.startHold + (event.clientX - r.startX) / pxPerMs;
    const snapped = Math.max(MIN_HOLD_MS, Math.round(raw / RESIZE_STEP_MS) * RESIZE_STEP_MS);
    onHoldPreview(r.index, snapped);
  };
  const handleResizeUp = (event) => {
    if (!resizeRef.current) return;
    event.stopPropagation();
    resizeRef.current = null;
    setResizingIndex(null);
    onHoldPreviewEnd();
  };

  // 눈금: 1초마다, 5초마다 시간 표시
  // (확대 정도에 맞춰 간격을 고른다: 작은 눈금 8px, 시간 글자 56px 이상 띄우기)
  const ticks = [];
  const pxPerSec = 1000 * pxPerMs;
  const minorSec = TICK_STEPS_SEC.find((s) => s * pxPerSec >= 8) ?? 60;
  const labelSec =
    TICK_STEPS_SEC.find((s) => s * pxPerSec >= 56 && Number.isInteger(Math.round((s / minorSec) * 1e6) / 1e6)) ??
    300;
  const labelMs = Math.round(labelSec * 1000);
  const tickCount = Math.floor(contentWidth / pxPerMs / (minorSec * 1000));
  for (let i = 0; i <= tickCount; i += 1) {
    const ms = Math.round(i * minorSec * 1000);
    const major = ms % labelMs === 0;
    ticks.push(
      <span
        key={ms}
        className={`fmTl__tick${major ? " fmTl__tick--major" : ""}`}
        style={{ left: ms * pxPerMs }}
      >
        {major ? formatTime(ms).replace(/\.0$/, "") : null}
      </span>,
    );
  }

  // 박자 눈금: 1박(8카운트 시작) 길게, 5박 짧게. 빽빽하면 5박부터 숨긴다
  const beatTicks = [];
  if (beatGrid) {
    const endMs = contentWidth / pxPerMs;
    const minGap = 6; // px
    let i = Math.max(0, gridIndexAt(0, beatGrid));
    for (let guard = 0; guard < 20000; guard += 1, i += 1) {
      const ms = gridTime(i, beatGrid);
      if (ms > endMs) break;
      if (ms < 0) continue;
      const { beat } = gridCount(i, beatGrid);
      if (beat !== 1 && beat !== 5) continue;
      const len = Math.min(...beatGrid.map((s) => s.len));
      const showFive = 4 * len * pxPerMs >= minGap;
      const showOne = 8 * len * pxPerMs >= minGap;
      if (beat === 5 ? !showFive : !showOne) continue;
      beatTicks.push(
        <span
          key={`b${i}`}
          className={`fmTl__beat${beat === 1 ? " fmTl__beat--one" : ""}`}
          style={{ left: ms * pxPerMs }}
        />,
      );
    }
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
            {loop && (loop.start != null || loop.end != null) ? (
              <div
                className={`fmTl__loop${loop.on ? " fmTl__loop--on" : ""}`}
                style={{
                  left: (loop.start ?? loop.end) * pxPerMs,
                  width:
                    loop.start != null && loop.end != null
                      ? Math.max(2, (loop.end - loop.start) * pxPerMs)
                      : 2,
                }}
                aria-hidden="true"
              />
            ) : null}
            {ticks}
            {beatTicks}
            {tempoMarks?.map((mark, i) => (
              <button
                key={mark.atMs}
                type="button"
                className="fmTl__tempo"
                style={{ left: mark.atMs * pxPerMs }}
                onClick={() => onScrub(mark.atMs)}
                title={`구간 ${i + 2} · ${mark.bpm} BPM (여기로 이동)`}
                aria-label={`템포 구간 ${i + 2}, ${mark.bpm} BPM 으로 이동`}
              >
                {mark.bpm}
              </button>
            ))}
          </div>
          <div className="fmTl__track" style={{ width: contentWidth }}>
            {preview ? (
              <div
                className="fmTl__slot"
                style={{
                  left: preview.slot.time.start * pxPerMs,
                  width: Math.max(2, (preview.slot.time.end - preview.slot.time.start) * pxPerMs),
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
              // 대형 사이가 잘 보이게 양옆을 CARD_GAP 만큼 띄운다
              const rawWidth = (t.end - t.start) * pxPerMs;
              const gap = rawWidth > CARD_GAP * 3 ? CARD_GAP : 0;
              const left =
                (dragging ? times[index].start * pxPerMs + reorder.dx : t.start * pxPerMs) + gap / 2;
              const width = Math.max(2, rawWidth - gap);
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
                      index % 2 === 1 && "fmTl__card--alt",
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
                      // 스페이스는 화면 전체의 재생 · 멈춤 단축키
                      if (e.key === "Enter") {
                        e.preventDefault();
                        onSelect(index);
                      }
                    }}
                  >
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
                    {resizingIndex === index ? (
                      <span className="fmTl__badge fmTl__badge--hold">{(formation.holdMs / 1000).toFixed(2)}s</span>
                    ) : null}
                    {commentCounts?.get(formation.id) ? <span className="fmTl__cmtDot" aria-hidden="true" /> : null}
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
                style={{ left: (times[times.length - 1]?.end ?? 0) * pxPerMs + 8 }}
                onClick={(e) => onAdd(e.currentTarget.getBoundingClientRect())}
                disabled={maxReached}
                aria-haspopup="menu"
                aria-label="대형 추가 (복제 · 프리셋)"
                title="대형 추가"
              >
                <IoAdd aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <div className="fmTl__playhead" aria-hidden="true" />
      {/* 확대·축소 (Ctrl+휠 · 두 손가락으로도) · 마지막 대형 끝으로 */}
      <div className="fmTlZoom">
        <button
          type="button"
          className="fmTlZoom__btn"
          onClick={() => zoomTo(zoomRef.current / ZOOM_STEP)}
          disabled={pxPerMs <= ZOOM_MIN + 1e-4}
          aria-label="타임라인 축소"
          title="축소"
        >
          <IoRemove aria-hidden />
        </button>
        <button
          type="button"
          className="fmTlZoom__btn"
          onClick={() => zoomTo(zoomRef.current * ZOOM_STEP)}
          disabled={pxPerMs >= ZOOM_MAX - 1e-4}
          aria-label="타임라인 확대"
          title="확대"
        >
          <IoAdd aria-hidden />
        </button>
        <button
          type="button"
          className="fmTlZoom__btn"
          onClick={() => onScrub(lastEndMs)}
          disabled={times.length === 0 || timeMs >= lastEndMs - 1}
          aria-label="마지막 대형 끝으로"
          title="마지막 대형 끝으로"
        >
          <IoPlaySkipForward aria-hidden />
        </button>
      </div>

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
