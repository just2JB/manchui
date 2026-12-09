import React, { useCallback, useEffect, useRef, useState } from "react";
import { IoAdd, IoRemove, IoScanOutline } from "react-icons/io5";
import { DANCER_RADIUS, curveControl, curvePoint } from "./formationModel";

/**
 * 무대 (SVG, 단위 m). 관객은 아래쪽.
 *
 * 조작
 * - 사람 누르기: 선택 (Shift·Ctrl·⌘ 또는 다중 선택 모드면 더하기/빼기)
 * - 사람 끌기: 선택된 사람들을 함께 옮김 (편집 권한이 있을 때)
 * - 사람 꾹 누르기·우클릭: 메뉴 (onDancerMenu)
 * - 빈 곳 끌기: 상자 안의 사람 선택 / 빈 곳 누르기: 선택 해제
 *
 * 화면 이동·확대
 * - 트랙패드 두 손가락 스와이프(휠): 이동 / 핀치(Ctrl+휠): 확대·축소
 * - 터치 두 손가락: 이동 + 핀치 확대·축소
 * - 마우스 휠 버튼 누른 채 끌기: 이동
 *
 * flipped: 관객을 위쪽에 두고 본다 (무대를 180° 돌린 화면). 저장 좌표는 그대로이고
 * 그릴 때와 누른 점을 읽을 때만 뒤집는다.
 */
const PAD = 0.8;
const AUDIENCE_GAP = 1;
const DRAG_THRESHOLD_PX = 4;
/** 댄서를 이만큼 누르고 있으면 메뉴 (이름·색·빼기) */
const LONG_PRESS_MS = 500;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 5;

function toStagePoint(svg, clientX, clientY) {
  const matrix = svg?.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y };
}

/** 화면 1px 이 무대 몇 m 인지 */
function unitsPerPixel(svg) {
  const matrix = svg?.getScreenCTM();
  return matrix && matrix.a ? 1 / matrix.a : 0.01;
}

function rectFrom(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** 점 색이 밝으면 진한 숫자, 어두우면 흰 숫자 */
function numberInk(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ""));
  if (!m) return "#141414";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "rgba(20, 20, 20, 0.88)" : "#ffffff";
}

const PATH_TRIM = DANCER_RADIUS + 0.06;

/**
 * 화면에 그릴 동선 (2차 베지어). 양 끝은 점 안으로 파고들지 않게 잘라 낸다.
 * 입력은 화면 좌표. 너무 짧으면 d 가 null.
 * @returns {{ d: string|null, tail: {x1,y1,x2,y2}|null, peak: {x,y} }}
 */
function curveGeometry(from, to, control) {
  const peak = curvePoint(from, to, control, 0.5);
  let len = 0;
  let prev = from;
  for (let i = 1; i <= 8; i += 1) {
    const p = curvePoint(from, to, control, i / 8);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  if (len <= PATH_TRIM * 2) return { d: null, tail: null, peak };
  const t0 = PATH_TRIM / len;
  const t1 = 1 - t0;
  const p0 = curvePoint(from, to, control, t0);
  const p1 = curvePoint(from, to, control, t1);
  // [t0, t1] 만 떼어 낸 곡선의 조절점
  const w0 = (1 - t0) * (1 - t1);
  const w1 = (1 - t0) * t1 + t0 * (1 - t1);
  const w2 = t0 * t1;
  const q = {
    x: w0 * from.x + w1 * control.x + w2 * to.x,
    y: w0 * from.y + w1 * control.y + w2 * to.y,
  };
  return {
    d: `M${p0.x} ${p0.y} Q${q.x} ${q.y} ${p1.x} ${p1.y}`,
    tail: { x1: q.x, y1: q.y, x2: p1.x, y2: p1.y },
    peak,
  };
}

/** 선 끝(x2,y2)에 붙이는 작은 화살촉 */
function arrowHead({ x1, y1, x2, y2 }, size = 0.16) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const bx = x2 - ux * size;
  const by = y2 - uy * size;
  const half = size * 0.55;
  return `${x2},${y2} ${bx - uy * half},${by + ux * half} ${bx + uy * half},${by - ux * half}`;
}

const FormationStage = ({
  stage,
  dancers,
  positions,
  previousPositions,
  showGhost,
  nextPositions,
  prevCurves,
  nextCurves,
  onCurveStart,
  onCurve,
  onCurveEnd,
  onCurveReset,
  flipped = false,
  selectedIds,
  canEdit,
  multiSelectMode,
  onSelectionChange,
  onDragStart,
  onDrag,
  onDragEnd,
  onDancerMenu,
}) => {
  const svgRef = useRef(null);
  const gestureRef = useRef(null);
  const touchesRef = useRef(new Map());
  const [marquee, setMarquee] = useState(null);

  const { width, depth } = stage;
  // 관객 쪽 여백은 관객이 있는 쪽(아래, 뒤집으면 위)에 둔다
  const base = {
    x: -PAD,
    y: flipped ? -AUDIENCE_GAP : -PAD,
    w: width + PAD * 2,
    h: depth + PAD + AUDIENCE_GAP,
  };
  /** 저장 좌표 ↔ 화면 좌표 (뒤집기는 자기 자신이 역함수) */
  const toView = (p) => (flipped ? { x: width - p.x, y: depth - p.y } : p);
  const baseCenter = { x: base.x + base.w / 2, y: base.y + base.h / 2 };

  // 보이는 영역: 가운데 좌표 + 배율. 무대 크기가 바뀌면 처음 화면으로
  const [view, setView] = useState({ cx: baseCenter.x, cy: baseCenter.y, zoom: 1 });
  const layoutKey = `${width}x${depth}${flipped ? "f" : ""}`;
  const [viewKey, setViewKey] = useState(layoutKey);
  if (viewKey !== layoutKey) {
    setViewKey(layoutKey);
    setView({ cx: baseCenter.x, cy: baseCenter.y, zoom: 1 });
  }
  const viewRef = useRef(view);
  viewRef.current = view;

  const vw = base.w / view.zoom;
  const vh = base.h / view.zoom;
  const viewBox = `${view.cx - vw / 2} ${view.cy - vh / 2} ${vw} ${vh}`;

  const fallback = { x: width / 2, y: depth / 2 };
  const positionOf = (id) => positions[id] ?? fallback;

  /** 화면 좌표 (clientX, clientY) 의 무대 점이 그대로 있도록 배율을 바꾼다 */
  const zoomAround = useCallback((nextZoom, clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return;
    const current = viewRef.current;
    const zoom = clampZoom(nextZoom);
    if (zoom === current.zoom) return;
    const rect = svg.getBoundingClientRect();
    const anchor = toStagePoint(svg, clientX, clientY);
    const scale = (unitsPerPixel(svg) * current.zoom) / zoom;
    setView({
      zoom,
      cx: anchor.x - (clientX - (rect.left + rect.width / 2)) * scale,
      cy: anchor.y - (clientY - (rect.top + rect.height / 2)) * scale,
    });
  }, []);

  const zoomByButton = (factor) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    zoomAround(viewRef.current.zoom * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  const resetView = () => setView({ cx: baseCenter.x, cy: baseCenter.y, zoom: 1 });

  // 휠: 페이지가 같이 스크롤되지 않도록 passive: false 로 직접 단다
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      if (event.ctrlKey || event.metaKey) {
        // 트랙패드 핀치는 Ctrl+휠로 들어온다
        zoomAround(viewRef.current.zoom * Math.exp(-event.deltaY * unit * 0.01), event.clientX, event.clientY);
        return;
      }
      const scale = unitsPerPixel(svg);
      setView((v) => ({
        ...v,
        cx: v.cx + event.deltaX * unit * scale,
        cy: v.cy + event.deltaY * unit * scale,
      }));
    };
    // macOS Safari: 트랙패드 핀치가 휠 대신 gesture 이벤트로 온다
    let gestureStartZoom = 1;
    const onGestureStart = (event) => {
      event.preventDefault();
      gestureStartZoom = viewRef.current.zoom;
    };
    const onGestureChange = (event) => {
      event.preventDefault();
      // iOS 는 터치 핀치에도 이 이벤트를 보낸다: 터치는 포인터 쪽에서 처리하므로 건너뛴다
      if (touchesRef.current.size > 0) return;
      zoomAround(gestureStartZoom * event.scale, event.clientX, event.clientY);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    svg.addEventListener("gesturestart", onGestureStart, { passive: false });
    svg.addEventListener("gesturechange", onGestureChange, { passive: false });
    return () => {
      svg.removeEventListener("wheel", onWheel);
      svg.removeEventListener("gesturestart", onGestureStart);
      svg.removeEventListener("gesturechange", onGestureChange);
    };
  }, [zoomAround]);

  /** 진행 중인 선택·끌기를 멈춘다 (두 번째 손가락이 닿았을 때 등) */
  const abortGesture = () => {
    const gesture = gestureRef.current;
    if (gesture?.pressTimer) window.clearTimeout(gesture.pressTimer);
    if (gesture?.kind === "dancer" && gesture.moved && gesture.canDrag) onDragEnd();
    if (gesture?.kind === "curve" && gesture.moved) onCurveEnd?.();
    if (gesture?.kind === "marquee") setMarquee(null);
    gestureRef.current = null;
  };

  const startPinch = () => {
    const points = [...touchesRef.current.values()];
    const svg = svgRef.current;
    const mid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
    gestureRef.current = {
      kind: "pinch",
      anchor: toStagePoint(svg, mid.x, mid.y),
      startDist: Math.max(1, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)),
      startZoom: viewRef.current.zoom,
      startScale: unitsPerPixel(svg),
    };
  };

  // 화면 이동(두 손가락·휠 버튼)은 사람·빈 곳 처리보다 먼저 가로챈다
  const handlePointerDownCapture = (event) => {
    const svg = svgRef.current;
    if (event.pointerType === "touch") {
      touchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touchesRef.current.size >= 2) {
        event.stopPropagation();
        abortGesture();
        svg.setPointerCapture(event.pointerId);
        if (touchesRef.current.size === 2) startPinch();
      }
      return;
    }
    if (event.button === 1) {
      event.preventDefault();
      event.stopPropagation();
      abortGesture();
      gestureRef.current = {
        kind: "pan",
        last: { x: event.clientX, y: event.clientY },
        scale: unitsPerPixel(svg),
      };
      svg.setPointerCapture(event.pointerId);
    }
  };

  const isAdditive = (event) =>
    multiSelectMode || event.shiftKey || event.ctrlKey || event.metaKey;

  const handleDancerPointerDown = (event, dancerId) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const svg = svgRef.current;
    const additive = isAdditive(event);
    const next = new Set(selectedIds);
    let toggledOff = false;
    if (additive) {
      if (next.has(dancerId)) {
        next.delete(dancerId);
        toggledOff = true;
      } else {
        next.add(dancerId);
      }
    } else if (!next.has(dancerId)) {
      next.clear();
      next.add(dancerId);
    }
    onSelectionChange(next);

    gestureRef.current = {
      kind: "dancer",
      dancerId,
      ids: [...next],
      startPoint: toStagePoint(svg, event.clientX, event.clientY),
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
      canDrag: canEdit && !toggledOff,
      // 여러 명이 선택된 상태에서 한 명을 그냥 누르면(끌지 않으면) 그 사람만 남긴다
      narrowOnTap: !additive && selectedIds.has(dancerId) && selectedIds.size > 1,
      longPressed: false,
      pressTimer: null,
    };
    const gesture = gestureRef.current;
    if (onDancerMenu) {
      const { clientX, clientY } = event;
      gesture.pressTimer = window.setTimeout(() => {
        if (gestureRef.current !== gesture || gesture.moved) return;
        gesture.longPressed = true;
        navigator.vibrate?.(12);
        onDancerMenu(gesture.ids.length > 0 ? gesture.ids : [dancerId], clientX, clientY);
      }, LONG_PRESS_MS);
    }
    svg.setPointerCapture(event.pointerId);
  };

  /** 동선 가운데 원 잡기 → 끌어서 휘기. a, b 는 저장 좌표 */
  const handleCurvePointerDown = (event, which, dancerId, a, b) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const svg = svgRef.current;
    gestureRef.current = {
      kind: "curve",
      which,
      dancerId,
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
    };
    svg.setPointerCapture(event.pointerId);
  };

  const handleDancerContextMenu = (event, dancerId) => {
    event.preventDefault();
    if (!onDancerMenu) return;
    const ids = selectedIds.has(dancerId) ? [...selectedIds] : [dancerId];
    if (!selectedIds.has(dancerId)) onSelectionChange(new Set(ids));
    onDancerMenu(ids, event.clientX, event.clientY);
  };

  const handleBackgroundPointerDown = (event) => {
    if (event.button !== 0) return;
    const svg = svgRef.current;
    gestureRef.current = {
      kind: "marquee",
      additive: isAdditive(event),
      startPoint: toStagePoint(svg, event.clientX, event.clientY),
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
    };
    svg.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (event.pointerType === "touch" && touchesRef.current.has(event.pointerId)) {
      touchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    const gesture = gestureRef.current;
    if (!gesture) return;

    if (gesture.kind === "pinch") {
      const points = [...touchesRef.current.values()];
      if (points.length < 2) return;
      const svg = svgRef.current;
      const rect = svg.getBoundingClientRect();
      const mid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const dist = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const zoom = clampZoom((gesture.startZoom * dist) / gesture.startDist);
      const scale = (gesture.startScale * gesture.startZoom) / zoom;
      setView({
        zoom,
        cx: gesture.anchor.x - (mid.x - (rect.left + rect.width / 2)) * scale,
        cy: gesture.anchor.y - (mid.y - (rect.top + rect.height / 2)) * scale,
      });
      return;
    }

    if (gesture.kind === "pan") {
      const dx = event.clientX - gesture.last.x;
      const dy = event.clientY - gesture.last.y;
      gesture.last = { x: event.clientX, y: event.clientY };
      setView((v) => ({ ...v, cx: v.cx - dx * gesture.scale, cy: v.cy - dy * gesture.scale }));
      return;
    }

    if (gesture.longPressed) return; // 메뉴를 띄웠으면 끌지 않는다
    if (!gesture.moved) {
      const dist = Math.hypot(
        event.clientX - gesture.startClient.x,
        event.clientY - gesture.startClient.y,
      );
      if (dist < DRAG_THRESHOLD_PX) return;
      gesture.moved = true;
      if (gesture.pressTimer) window.clearTimeout(gesture.pressTimer);
      if (gesture.kind === "dancer" && gesture.canDrag) onDragStart(gesture.ids);
      if (gesture.kind === "curve") onCurveStart?.();
    }
    const point = toStagePoint(svgRef.current, event.clientX, event.clientY);
    if (gesture.kind === "curve") {
      const stored = toView(point); // 뒤집기는 자기 자신이 역함수
      onCurve?.(gesture.which, gesture.dancerId, {
        dx: stored.x - gesture.mid.x,
        dy: stored.y - gesture.mid.y,
      });
      return;
    }
    if (gesture.kind === "dancer") {
      if (!gesture.canDrag) return;
      const sign = flipped ? -1 : 1;
      onDrag(
        { dx: (point.x - gesture.startPoint.x) * sign, dy: (point.y - gesture.startPoint.y) * sign },
        gesture.dancerId,
        gesture.ids,
      );
    } else {
      setMarquee(rectFrom(gesture.startPoint, point));
    }
  };

  const finishGesture = (event, cancelled) => {
    touchesRef.current.delete(event.pointerId);
    const svg = svgRef.current;
    if (svg?.hasPointerCapture?.(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    const gesture = gestureRef.current;
    if (!gesture) return;

    if (gesture.kind === "pinch") {
      // 손가락이 하나라도 떨어지면 끝. 남은 손가락은 뗄 때까지 아무것도 안 한다
      if (touchesRef.current.size < 2) gestureRef.current = null;
      return;
    }
    gestureRef.current = null;
    if (gesture.pressTimer) window.clearTimeout(gesture.pressTimer);
    if (gesture.kind === "pan") return;
    if (gesture.kind === "curve") {
      if (gesture.moved) onCurveEnd?.();
      return;
    }

    if (gesture.kind === "dancer") {
      if (gesture.longPressed) return;
      if (gesture.moved && gesture.canDrag) onDragEnd();
      else if (!cancelled && !gesture.moved && gesture.narrowOnTap) {
        onSelectionChange(new Set([gesture.dancerId]));
      }
      return;
    }

    setMarquee(null);
    if (cancelled) return;
    if (!gesture.moved) {
      if (!gesture.additive) onSelectionChange(new Set());
      return;
    }
    const box = rectFrom(gesture.startPoint, toStagePoint(svg, event.clientX, event.clientY));
    const inside = dancers
      .filter((d) => {
        const p = toView(positionOf(d.id));
        return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
      })
      .map((d) => d.id);
    const next = gesture.additive ? new Set([...selectedIds, ...inside]) : new Set(inside);
    onSelectionChange(next);
  };

  const gridLines = [];
  for (let x = 1; x < width; x += 1) {
    gridLines.push(
      <line key={`gx${x}`} x1={x} y1={0} x2={x} y2={depth} className="fmStage__grid" />,
    );
  }
  for (let y = 1; y < depth; y += 1) {
    gridLines.push(
      <line key={`gy${y}`} x1={0} y1={y} x2={width} y2={y} className="fmStage__grid" />,
    );
  }

  // 이전 대형 → 지금 대형 이동. 고른 사람은 항상 강조, 나머지는 '이전 대형'을 켰을 때만 흐리게
  const paths =
    previousPositions && showGhost
    ? dancers
        .map((dancer) => {
          const from = previousPositions[dancer.id];
          if (!from) return null;
          const selected = selectedIds.has(dancer.id);
          const to = positionOf(dancer.id);
          return { id: dancer.id, from, to, selected, color: dancer.color };
        })
        .filter(Boolean)
    : [];

  // 지금 대형 → 다음 대형. 이전 대형(점선 테두리)과 달리 옅게 채운 점 + 동글동글한 점선
  const nextPaths = nextPositions
    ? dancers
        .map((dancer) => {
          const to = nextPositions[dancer.id];
          if (!to) return null;
          return {
            id: dancer.id,
            from: positionOf(dancer.id),
            to,
            selected: selectedIds.has(dancer.id),
            color: dancer.color,
          };
        })
        .filter(Boolean)
    : [];

  // 동선을 고칠 수 있을 때만 가운데 원을 단다 (너무 짧은 동선은 빼고)
  const curvesEditable = canEdit && Boolean(onCurve);
  const handleOf = (which, curves) => ({ id, from, to, color }) => {
    const control = curveControl(from, to, curves?.[id]);
    const viewFrom = toView(from);
    const viewTo = toView(to);
    if (Math.hypot(viewTo.x - viewFrom.x, viewTo.y - viewFrom.y) <= PATH_TRIM * 2) return null;
    return {
      key: `${which}-${id}`,
      which,
      id,
      a: from,
      b: to,
      peak: toView(curvePoint(from, to, control, 0.5)),
      color,
      curved: Boolean(curves?.[id]),
    };
  };
  const curveHandles = curvesEditable
    ? [
        ...(prevCurves !== null ? paths.map(handleOf("prev", prevCurves)) : []),
        ...nextPaths.map(handleOf("next", nextCurves)),
      ].filter(Boolean)
    : [];

  return (
    <div className="fmStageView">
      <svg
        ref={svgRef}
        className="fmStage"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        onPointerDownCapture={handlePointerDownCapture}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishGesture(e, false)}
        onPointerCancel={(e) => finishGesture(e, true)}
        onAuxClick={(e) => e.preventDefault()}
        role="application"
        aria-label={`무대 ${width}m × ${depth}m`}
      >
        {/* 화면 이동 후에도 빈 곳 어디든 누를 수 있게 넉넉히 깐다 */}
        <rect
          x={base.x - base.w * 10}
          y={base.y - base.h * 10}
          width={base.w * 21}
          height={base.h * 21}
          className="fmStage__hit"
          onPointerDown={handleBackgroundPointerDown}
        />
        <rect x={0} y={0} width={width} height={depth} className="fmStage__floor" pointerEvents="none" />
        <g pointerEvents="none">
          {gridLines}
          <line x1={width / 2} y1={0} x2={width / 2} y2={depth} className="fmStage__center" />
          <text
            x={width / 2}
            y={flipped ? -AUDIENCE_GAP * 0.62 : depth + AUDIENCE_GAP * 0.62}
            className="fmStage__audience"
          >
            관객
          </text>
          <text x={0} y={flipped ? depth + PAD * 0.65 : -PAD * 0.35} className="fmStage__size">
            {width}m × {depth}m
          </text>
        </g>

        <g pointerEvents="none">
          {nextPaths.map(({ id, from: rawFrom, to: rawTo, selected, color }) => {
            const g = curveGeometry(
              toView(rawFrom),
              toView(rawTo),
              toView(curveControl(rawFrom, rawTo, nextCurves?.[id])),
            );
            const to = toView(rawTo);
            return (
              <g
                key={`next-${id}`}
                className={`fmStage__next${selected ? " fmStage__next--selected" : ""}`}
                style={{ color }}
              >
                {g.d ? <path d={g.d} className="fmStage__nextPath" /> : null}
                {g.tail ? <polygon points={arrowHead(g.tail, 0.13)} className="fmStage__arrowHead" /> : null}
                <circle cx={to.x} cy={to.y} r={DANCER_RADIUS * 0.75} className="fmStage__nextGhost" />
              </g>
            );
          })}
          {paths.map(({ id, from: rawFrom, to: rawTo, selected, color }) => {
            const g = curveGeometry(
              toView(rawFrom),
              toView(rawTo),
              toView(curveControl(rawFrom, rawTo, prevCurves?.[id])),
            );
            const from = toView(rawFrom);
            return (
              <g
                key={id}
                className={selected ? "fmStage__move fmStage__move--selected" : "fmStage__move"}
                style={{ color }}
              >
                {g.d ? <path d={g.d} className="fmStage__path" /> : null}
                {g.tail && selected ? <polygon points={arrowHead(g.tail)} className="fmStage__arrowHead" /> : null}
                <circle cx={from.x} cy={from.y} r={DANCER_RADIUS * 0.75} className="fmStage__ghost" />
              </g>
            );
          })}
        </g>

        {/* 동선 가운데 원: 끌면 휘고, 두 번 누르면 곧게 */}
        {curveHandles.length > 0 ? (
          <g>
            {curveHandles.map(({ key, which, id, a, b, peak, color, curved }) => (
              <g
                key={key}
                className={`fmStage__bend${curved ? " fmStage__bend--curved" : ""}`}
                style={{ color }}
                onPointerDown={(e) => handleCurvePointerDown(e, which, id, a, b)}
                onDoubleClick={() => onCurveReset?.(which, id)}
              >
                <circle cx={peak.x} cy={peak.y} r={0.22} className="fmStage__bendHit" />
                <circle cx={peak.x} cy={peak.y} r={0.075} className="fmStage__bendDot" />
                <title>끌어서 동선 휘기 · 두 번 누르면 곧게</title>
              </g>
            ))}
          </g>
        ) : null}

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

        {dancers.map((dancer, index) => {
          const p = toView(positionOf(dancer.id));
          const selected = selectedIds.has(dancer.id);
          return (
            <g
              key={dancer.id}
              transform={`translate(${p.x} ${p.y})`}
              className={`fmDancer${selected ? " fmDancer--selected" : ""}${canEdit ? " fmDancer--draggable" : ""}`}
              onPointerDown={(e) => handleDancerPointerDown(e, dancer.id)}
              onContextMenu={(e) => handleDancerContextMenu(e, dancer.id)}
            >
              <circle r={DANCER_RADIUS * 1.6} className="fmDancer__hit" />
              {selected ? <circle r={DANCER_RADIUS + 0.07} className="fmDancer__ring" /> : null}
              <circle r={DANCER_RADIUS} fill={dancer.color} className="fmDancer__dot" />
              <circle r={DANCER_RADIUS - 0.035} className="fmDancer__shine" />
              <text
                className="fmDancer__num"
                fill={numberInk(dancer.color)}
                fontSize={index + 1 >= 10 ? 0.25 : 0.3}
                dominantBaseline="central"
              >
                {index + 1}
              </text>
              <text className="fmDancer__name" y={DANCER_RADIUS + 0.34}>
                {dancer.name}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="fmZoom" role="group" aria-label="화면 확대·축소">
        <button type="button" className="fmZoom__btn" onClick={() => zoomByButton(1 / 1.25)} aria-label="축소">
          <IoRemove aria-hidden />
        </button>
        <button type="button" className="fmZoom__value" onClick={resetView} title="무대 전체 보기">
          {Math.round(view.zoom * 100)}%
        </button>
        <button type="button" className="fmZoom__btn" onClick={() => zoomByButton(1.25)} aria-label="확대">
          <IoAdd aria-hidden />
        </button>
        <button type="button" className="fmZoom__btn" onClick={resetView} aria-label="무대 전체 보기" title="무대 전체 보기">
          <IoScanOutline aria-hidden />
        </button>
      </div>
    </div>
  );
};

export default FormationStage;
