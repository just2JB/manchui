import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoAdd, IoContractOutline, IoRemove, IoScanOutline } from "react-icons/io5";
import { MarkGlyph } from "./MarkBar";
import { placePanel } from "./placePanel";
import {
  DANCER_RADIUS,
  cubicPoint,
  curveAnchors,
  curveControls,
  distanceMarks,
  gridXs,
  gridYs,
  isTwoPointCurve,
  markObject,
  stageOutline,
  stageShape,
} from "./formationModel";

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


/** 3차 베지어의 blossom f(u, v, w) */
function blossom(pts, u, v, w) {
  const step = (ps, t) => ps.slice(1).map((p, i) => ({
    x: ps[i].x + (p.x - ps[i].x) * t,
    y: ps[i].y + (p.y - ps[i].y) * t,
  }));
  return step(step(step(pts, u), v), w)[0];
}

/**
 * 화면에 그릴 동선 (3차 베지어). 양 끝은 점 안으로 파고들지 않게 잘라 낸다.
 * 입력은 화면 좌표. 너무 짧으면 d 가 null.
 * @returns {{ d: string|null, tail: {x1,y1,x2,y2}|null }}
 */
/** start: 앞부분(0~start)은 그리지 않는다 (이동 중에 이미 지나간 동선) */
function curveGeometry(from, to, [c1, c2], start = 0) {
  const pts = [from, c1, c2, to];
  let len = 0;
  let prev = from;
  for (let i = 1; i <= 12; i += 1) {
    const p = cubicPoint(from, c1, c2, to, i / 12);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  if (len <= PATH_TRIM * 2) return { d: null, tail: null };
  const t1 = 1 - PATH_TRIM / len;
  const t0 = Math.max(PATH_TRIM / len, start + (start > 0 ? PATH_TRIM / len : 0));
  if (t0 >= t1) return { d: null, tail: null };
  // [t0, t1] 만 떼어 낸 곡선의 조절점
  const p0 = blossom(pts, t0, t0, t0);
  const q1 = blossom(pts, t0, t0, t1);
  const q2 = blossom(pts, t0, t1, t1);
  const p1 = blossom(pts, t1, t1, t1);
  return {
    d: `M${p0.x} ${p0.y} C${q1.x} ${q1.y} ${q2.x} ${q2.y} ${p1.x} ${p1.y}`,
    tail: { x1: q2.x, y1: q2.y, x2: p1.x, y2: p1.y },
  };
}

/** 저장 좌표의 동선 → 화면 좌표의 조절점 */
const viewControls = (toView, a, b, bend) => curveControls(a, b, bend).map(toView);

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
  nextFrom = null,
  nextStart = 0,
  prevCurves,
  nextCurves,
  onCurveStart,
  onCurve,
  onCurveEnd,
  onCurveReset,
  onCurveSplit,
  flipped = false,
  mirrored = false,
  selectedIds,
  canEdit,
  tween = false,
  focused = false,
  onToggleFocus,
  zoomTarget = null,
  multiSelectMode,
  onSelectionChange,
  onDragStart,
  onDrag,
  onDragEnd,
  onDancerMenu,
  onStageMenu,
  marks = [],
  markMode = false,
  selectedMarkId = null,
  onMarkAdd,
  onMarkSelect,
  onMarkMove,
  facingRing = null,
  facingPanel = null,
}) => {
  const svgRef = useRef(null);
  const markDragRef = useRef(null);
  const gestureRef = useRef(null);
  const touchesRef = useRef(new Map());
  const [marquee, setMarquee] = useState(null);
  // 꾹 눌러 영역 고르기가 준비된 자리 (표시용)
  const [armedAt, setArmedAt] = useState(null);
  // 거리 숫자: 올리면(호버) 그 선을 강조, 누르면 고정 { axis: "x" | "y", at }
  const [distHover, setDistHover] = useState(null);
  const [distPin, setDistPin] = useState(null);

  const { width, depth } = stage;
  // 무대 아래 공간(앞·뒤·좌·우) · 돌출 무대까지 감싼 범위. 무대 왼쪽 뒤가 (0, 0)이라 음수일 수 있다
  const shape = stageShape(stage);
  const bounds = shape.bounds;
  const spanX = bounds.x1 - bounds.x0;
  const spanY = bounds.y1 - bounds.y0;
  // 관객 쪽 여백은 관객이 있는 쪽(아래, 뒤집으면 위)에 둔다
  const base = {
    x: bounds.x0 - PAD,
    y: bounds.y0 - (flipped ? AUDIENCE_GAP : PAD),
    w: spanX + PAD * 2,
    h: spanY + PAD + AUDIENCE_GAP,
  };
  const flipX = bounds.x0 + bounds.x1;
  const flipY = bounds.y0 + bounds.y1;
  /** 저장 좌표 ↔ 화면 좌표 (뒤집기 · 거울은 자기 자신이 역함수). 거울 = 좌우만 한 번 더 뒤집기 */
  const toView = (p) => {
    if (!flipped && !mirrored) return p;
    const x = flipped ? flipX - p.x : p.x;
    return { x: mirrored ? flipX - x : x, y: flipped ? flipY - p.y : p.y };
  };
  /** 저장 좌표 사각형 → 화면 사각형 */
  const rectView = (x, y, w, h) => {
    const r = flipped ? { x: flipX - x - w, y: flipY - y - h, w, h } : { x, y, w, h };
    return mirrored ? { ...r, x: flipX - r.x - w } : r;
  };
  const baseCenter = { x: base.x + base.w / 2, y: base.y + base.h / 2 };

  // 보이는 영역: 가운데 좌표 + 배율. 무대 크기가 바뀌면 처음 화면으로
  const [view, setView] = useState({ cx: baseCenter.x, cy: baseCenter.y, zoom: 1 });
  const layoutKey = `${bounds.x0},${bounds.y0},${bounds.x1},${bounds.y1}${flipped ? "f" : ""}${mirrored ? "m" : ""}`;
  const [viewKey, setViewKey] = useState(layoutKey);
  // 앞뒤 회전 · 좌우 반전을 바꾸면 무대가 실제로 돌거나 뒤집히는 모습을 잠깐 보여준다
  const [orient, setOrient] = useState({ flipped, mirrored, anim: null, n: 0 });
  if (orient.flipped !== flipped || orient.mirrored !== mirrored) {
    setOrient({ flipped, mirrored, anim: orient.flipped !== flipped ? "Rot" : "Mir", n: orient.n + 1 });
  }
  const orientAnim = orient.anim ? ` fmStage--anim${orient.anim}${orient.n % 2}` : "";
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
  /** 저장 좌표 방향(0 = 관객 쪽) → 화면 방향 단위 벡터 */
  const viewDir = (deg) => {
    const a = ((deg || 0) * Math.PI) / 180;
    let x = Math.sin(a);
    let y = Math.cos(a);
    if (flipped) {
      x = -x;
      y = -y;
    }
    if (mirrored) x = -x;
    return { x, y };
  };
  const ringDragRef = useRef(null);
  // 방향 원을 잡고 있는 손가락 · 마우스 자리 (가운데에서 선을 이어 잡힌 걸 보여 준다)
  const [ringTouch, setRingTouch] = useState(null);
  const panelRef = useRef(null);
  const hostRef = useRef(null);
  // 3D 설정 창: 방향 원 둘레 (원 · 사람을 가리지 않게). 화면 이동 · 확대 · 창 크기가 바뀌어도 따라가게 매 프레임 확인
  const panelOpen = Boolean(facingRing && facingPanel);
  useLayoutEffect(() => {
    if (!panelOpen) return undefined;
    let raf = 0;
    let last = "";
    const place = () => {
      raf = requestAnimationFrame(place);
      const panel = panelRef.current;
      const svg = svgRef.current;
      const host = hostRef.current;
      const anchor = panel?.dataset.anchor;
      const ctm = svg?.getScreenCTM();
      if (!panel || !host || !anchor || !ctm) return;
      const rect = host.getBoundingClientRect();
      const key = `${anchor}|${ctm.a},${ctm.e},${ctm.f}|${rect.left},${rect.top},${rect.width},${rect.height}|${panel.offsetWidth},${panel.offsetHeight}`;
      if (key === last) return;
      last = key;
      const [ax, ay, ar] = anchor.split(",").map(Number);
      const pt = new DOMPoint(ax, ay).matrixTransform(ctm);
      const r = ar * Math.hypot(ctm.a, ctm.b);
      const x = pt.x - rect.left;
      const y = pt.y - rect.top;
      placePanel(panel, host, { x0: x - r, y0: y - r, x1: x + r, y1: y + r });
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [panelOpen]);
  // 3D 설정: 고른 사람들 가운데 원 · 손잡이를 돌려 방향 (45° 단위)
  const ring = (() => {
    if (!facingRing) return null;
    const pts = facingRing.ids.map((id) => positions[id]).filter(Boolean);
    if (pts.length === 0) return null;
    const c = { x: pts.reduce((a, q) => a + q.x, 0) / pts.length, y: pts.reduce((a, q) => a + q.y, 0) / pts.length };
    const radius = Math.max(0.9, ...pts.map((q) => Math.hypot(q.x - c.x, q.y - c.y) + DANCER_RADIUS + 0.35));
    return { c, radius };
  })();
  const ringAngle = (e) => {
    const q = toView(toStagePoint(svgRef.current, e.clientX, e.clientY));
    const deg = (Math.atan2(q.x - ring.c.x, q.y - ring.c.y) * 180) / Math.PI;
    return (((Math.round(deg / 45) * 45) % 360) + 360) % 360;
  };
  const ringEl = ring
    ? (() => {
        const cv = toView(ring.c);
        const d = viewDir(facingRing.facing ?? 0);
        const hx = cv.x + d.x * ring.radius;
        const hy = cv.y + d.y * ring.radius;
        const down = (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          ringDragRef.current = e.pointerId;
          setRingTouch(toStagePoint(svgRef.current, e.clientX, e.clientY));
          facingRing.onRotate(null, "start");
          facingRing.onRotate(ringAngle(e), "move");
        };
        const move = (e) => {
          if (ringDragRef.current !== e.pointerId) return;
          setRingTouch(toStagePoint(svgRef.current, e.clientX, e.clientY));
          facingRing.onRotate(ringAngle(e), "move");
        };
        const up = (e) => {
          if (ringDragRef.current !== e.pointerId) return;
          ringDragRef.current = null;
          setRingTouch(null);
          facingRing.onRotate(null, "end");
        };
        const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
        return (
          <g className={`fmFacingRing${ringTouch ? " fmFacingRing--active" : ""}`}>
            <circle cx={cv.x} cy={cv.y} r={ring.radius} className="fmFacingRing__band" />
            {ringTouch ? (
              <>
                <line x1={cv.x} y1={cv.y} x2={ringTouch.x} y2={ringTouch.y} className="fmFacingRing__pull" />
                <circle cx={ringTouch.x} cy={ringTouch.y} r={0.13} className="fmFacingRing__finger" />
              </>
            ) : null}
            {Array.from({ length: 8 }, (_, k) => {
              const t = viewDir(k * 45);
              return <circle key={k} cx={cv.x + t.x * ring.radius} cy={cv.y + t.y * ring.radius} r={0.06} className="fmFacingRing__tick" />;
            })}
            <line x1={cv.x} y1={cv.y} x2={hx} y2={hy} className="fmFacingRing__spoke" />
            <circle cx={hx} cy={hy} r={ringTouch ? 0.24 : 0.17} className={`fmFacingRing__knob${facingRing.facing == null ? " fmFacingRing__knob--mixed" : ""}`} />
            {/* 잡는 곳: 원 둘레 전체 */}
            <circle cx={cv.x} cy={cv.y} r={ring.radius} className="fmFacingRing__hit" {...handlers} />
            <circle cx={hx} cy={hy} r={0.3} className="fmFacingRing__hit fmFacingRing__hit--knob" {...handlers} />
          </g>
        );
      })()
    : null;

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
    setArmedAt(null);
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
  const handleCurvePointerDown = (event, handle) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const svg = svgRef.current;
    const { which, id: dancerId, a, b, slot, bend } = handle;
    const t = !isTwoPointCurve(bend) ? 0.5 : slot === 0 ? 1 / 3 : 2 / 3;
    gestureRef.current = {
      kind: "curve",
      which,
      dancerId,
      slot,
      bend,
      mid: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
      longPressed: false,
      pressTimer: null,
    };
    // 꾹 누르기: 점 1개(또는 직선) → 점 2개, 점 2개 → 곧게
    const gesture = gestureRef.current;
    gesture.pressTimer = window.setTimeout(() => {
      if (gestureRef.current !== gesture || gesture.moved) return;
      gesture.longPressed = true;
      navigator.vibrate?.(12);
      if (isTwoPointCurve(bend)) onCurveReset?.(which, dancerId);
      else onCurveSplit?.(which, dancerId);
    }, LONG_PRESS_MS);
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
    if (markMode) {
      // 마킹 편집: 빈 곳 누르기 = 마킹 추가 (고른 마킹이 있으면 먼저 고르기만 푼다)
      onMarkAdd?.(toView(toStagePoint(svg, event.clientX, event.clientY)));
      return;
    }
    const touch = event.pointerType === "touch";
    // 빈 곳 끌기 = 화면 이동. Shift · Ctrl 끌기, 꾹 누른 다음 끌기 = 영역 고르기
    const panFirst = !(event.shiftKey || event.ctrlKey || event.metaKey);
    gestureRef.current = {
      kind: "marquee",
      additive: isAdditive(event),
      startPoint: toStagePoint(svg, event.clientX, event.clientY),
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
      longPressed: false,
      pressTimer: null,
      // 끌기 = 화면 이동, 꾹 누른 다음 움직이면 영역 고르기 (armed). 무대 메뉴는 오른쪽 클릭만
      touch,
      panFirst,
      armed: false,
    };
    const gesture = gestureRef.current;
    if (panFirst) {
      gesture.pressTimer = window.setTimeout(() => {
        if (gestureRef.current !== gesture || gesture.moved) return;
        gesture.armed = true;
        setArmedAt(gesture.startPoint);
        navigator.vibrate?.(12);
      }, LONG_PRESS_MS);
    }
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
    // 빈 곳을 바로 끌면 화면 이동 (꾹 누른 다음이면 아래로 내려가 영역 고르기)
    if (gesture.kind === "marquee" && gesture.panFirst && !gesture.armed && !gesture.moved) {
      if (Math.hypot(event.clientX - gesture.startClient.x, event.clientY - gesture.startClient.y) < DRAG_THRESHOLD_PX) return;
      if (gesture.pressTimer) window.clearTimeout(gesture.pressTimer);
      const scale = unitsPerPixel(svgRef.current);
      const dx = event.clientX - gesture.startClient.x;
      const dy = event.clientY - gesture.startClient.y;
      gestureRef.current = { kind: "pan", last: { x: event.clientX, y: event.clientY }, scale };
      setView((v) => ({ ...v, cx: v.cx - dx * scale, cy: v.cy - dy * scale }));
      return;
    }
    if (!gesture.moved) {
      const dist = Math.hypot(
        event.clientX - gesture.startClient.x,
        event.clientY - gesture.startClient.y,
      );
      if (dist < DRAG_THRESHOLD_PX) return;
      gesture.moved = true;
      if (gesture.armed) setArmedAt(null);
      if (gesture.pressTimer) window.clearTimeout(gesture.pressTimer);
      if (gesture.kind === "dancer" && gesture.canDrag) onDragStart(gesture.ids);
      if (gesture.kind === "curve") onCurveStart?.();
    }
    const point = toStagePoint(svgRef.current, event.clientX, event.clientY);
    if (gesture.kind === "curve") {
      const stored = toView(point); // 뒤집기는 자기 자신이 역함수
      const dx = stored.x - gesture.mid.x;
      const dy = stored.y - gesture.mid.y;
      let bend = { dx, dy };
      if (isTwoPointCurve(gesture.bend)) {
        bend = gesture.slot === 0 ? { ...gesture.bend, dx, dy } : { ...gesture.bend, dx2: dx, dy2: dy };
      }
      onCurve?.(gesture.which, gesture.dancerId, bend);
      return;
    }
    if (gesture.kind === "dancer") {
      if (!gesture.canDrag) return;
      const sign = flipped ? -1 : 1;
      const signX = mirrored ? -sign : sign;
      onDrag(
        { dx: (point.x - gesture.startPoint.x) * signX, dy: (point.y - gesture.startPoint.y) * sign },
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
    setArmedAt(null);
    if (cancelled || gesture.longPressed) return;
    // 꾹 누르고 그냥 떼면 아무것도 안 한다
    if (!gesture.moved && gesture.armed) return;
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

  // 격자는 본무대에만 (무대 설정의 한 칸, 가운데 · 앞 가장자리에서 시작)
  const gridLines = [];
  for (const x of gridXs(stage, 0, width)) {
    const a = toView({ x, y: 0 });
    const b = toView({ x, y: depth });
    gridLines.push(<line key={`gx${x}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="fmStage__grid" />);
  }
  for (const y of gridYs(stage, 0, depth)) {
    const a = toView({ x: 0, y });
    const b = toView({ x: width, y });
    gridLines.push(<line key={`gy${y}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="fmStage__grid" />);
  }
  // 무대 바닥: 본무대 + 돌출 무대를 한 덩어리로 (사이에 선이 안 생기게)
  const t = shape.thrust;
  // 돌출 무대 격자: 본무대와 같은 칸에 맞춘다
  if (t) {
    for (const x of gridXs(stage, t.x, t.x + t.width)) {
      const a = toView({ x, y: depth });
      const b = toView({ x, y: depth + t.depth });
      gridLines.push(<line key={`tx${x}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="fmStage__grid" />);
    }
    for (const y of gridYs(stage, depth, depth + t.depth)) {
      const a = toView({ x: t.x, y });
      const b = toView({ x: t.x + t.width, y });
      gridLines.push(<line key={`ty${y}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="fmStage__grid" />);
    }
  }
  const outline = stageOutline(shape)
    .map(toView)
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
  const f = shape.floor;
  const frontRect = f ? rectView(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0) : null;
  // "무대 아래" 글씨: 가장 넓은 쪽 바닥 띠 가운데
  const floorLabel = (() => {
    if (!f) return null;
    // 돌출 무대가 앞쪽 가운데를 가리면 앞쪽 글씨는 왼쪽 빈 곳으로 비킨다
    const frontX = t ? (f.x0 + t.x) / 2 : width / 2;
    const bands = [
      { size: shape.front, p: { x: frontX, y: depth + shape.front / 2 } },
      { size: shape.back, p: { x: width / 2, y: -shape.back / 2 } },
      { size: shape.left, p: { x: -shape.left / 2, y: depth / 2 }, vertical: true },
      { size: shape.right, p: { x: width + shape.right / 2, y: depth / 2 }, vertical: true },
    ].sort((a, b) => b.size - a.size);
    const band = bands[0];
    if (band.size < 0.6) return null;
    return { ...toView(band.p), vertical: band.vertical };
  })();
  // 거리 표기 (본무대 가장자리에 붙여서, 무대 아래 공간은 무시)
  //  세로선: 무대 앞에 센터 0 에서 2칸마다 · 가로선: 무대 왼쪽에 앞에서부터 2칸마다
  const distActive = distPin ?? distHover;
  const distMark = (key, axis, at, label, tickA, tickB, textAt) => {
    const a = toView(tickA);
    const b = toView(tickB);
    const t = toView(textAt);
    const on = distActive?.axis === axis && distActive.at === at;
    const pinned = distPin?.axis === axis && distPin.at === at;
    return (
      <g
        key={key}
        className={`fmStage__dist${on ? " fmStage__dist--on" : ""}${pinned ? " fmStage__dist--pinned" : ""}`}
        aria-pressed={pinned}
        onPointerEnter={(e) => e.pointerType === "mouse" && setDistHover({ axis, at })}
        onPointerLeave={() => setDistHover(null)}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDistPin(pinned ? null : { axis, at });
        }}
      >
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        <circle cx={t.x} cy={t.y} r={0.2} className="fmStage__distHit" />
        <text x={t.x} y={t.y}>
          {label}
        </text>
      </g>
    );
  };
  // 돌출 무대에 걸리는 숫자는 돌출 무대 끝에 붙이고, 강조선도 거기까지
  const thrust = shape.thrust;
  const frontAt = (x) =>
    thrust && x >= thrust.x - 1e-6 && x <= thrust.x + thrust.width + 1e-6 ? depth + thrust.depth : depth;
  const distMarks = [];
  const marksAt = distanceMarks(stage);
  for (const { x, label, key } of marksAt.xs) {
    const fy = frontAt(x);
    distMarks.push(distMark(`dx${key}`, "x", x, label, { x, y: fy }, { x, y: fy + 0.1 }, { x, y: fy + 0.26 }));
  }
  for (const { y, label } of marksAt.ys) {
    distMarks.push(distMark(`dy${label}`, "y", y, label, { x: 0, y }, { x: -0.1, y }, { x: -0.26, y }));
  }
  // 강조한 거리의 선: 본무대를 가로지른다
  const distLine = distActive
    ? distActive.axis === "x"
      ? [toView({ x: distActive.at, y: 0 }), toView({ x: distActive.at, y: frontAt(distActive.at) })]
      : [toView({ x: 0, y: distActive.at }), toView({ x: width, y: distActive.at })]
    : null;
  const centerA = toView({ x: width / 2, y: 0 });
  const centerB = toView({ x: width / 2, y: depth });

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
            // 이동 중이면 출발 자리부터 도착 자리까지 전체 동선
            from: nextFrom?.[dancer.id] ?? positionOf(dancer.id),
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
    const viewFrom = toView(from);
    const viewTo = toView(to);
    if (Math.hypot(viewTo.x - viewFrom.x, viewTo.y - viewFrom.y) <= PATH_TRIM * 2) return null;
    const bend = curves?.[id] ?? null;
    return curveAnchors(from, to, bend).map((point, slot) => ({
      key: `${which}-${id}-${slot}`,
      which,
      id,
      slot,
      bend,
      a: from,
      b: to,
      peak: toView(point),
      color,
      curved: Boolean(bend),
      two: isTwoPointCurve(bend),
    }));
  };
  const curveHandles = curvesEditable
    ? [
        ...(prevCurves !== null ? paths.map(handleOf("prev", prevCurves)) : []),
        ...nextPaths.map(handleOf("next", nextCurves)),
      ]
        .filter(Boolean)
        .flat()
    : [];

  // 확대·축소 (모바일 편집 화면은 무대 밖 줄로 옮겨 그린다)
  const zoomEl = (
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
      <button
        type="button"
        className={`fmZoom__btn${focused ? " fmZoom__btn--on" : ""}`}
        onClick={() => {
          resetView();
          onToggleFocus?.();
        }}
        aria-label={focused ? "원래 화면으로" : "무대 전체 보기"}
        aria-pressed={onToggleFocus ? focused : undefined}
        title={focused ? "원래 화면으로 (Esc)" : "무대 전체 보기: 재생 바 · 옵션을 숨기고 크게"}
      >
        {focused ? <IoContractOutline aria-hidden /> : <IoScanOutline aria-hidden />}
      </button>
    </div>
  );
  return (
    <div className="fmStageView" ref={hostRef}>
      <svg
        ref={svgRef}
        className={`fmStage${tween ? " fmStage--tween" : ""}${markMode ? " fmStage--marking" : ""}${orientAnim}`}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        onPointerDownCapture={handlePointerDownCapture}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishGesture(e, false)}
        onPointerCancel={(e) => finishGesture(e, true)}
        onAuxClick={(e) => e.preventDefault()}
        role="application"
        aria-label={`무대 ${width} × ${depth}칸`}
      >
        {/* 화면 이동 후에도 빈 곳 어디든 누를 수 있게 넉넉히 깐다 */}
        <rect
          x={base.x - base.w * 10}
          y={base.y - base.h * 10}
          width={base.w * 21}
          height={base.h * 21}
          className="fmStage__hit"
          onPointerDown={handleBackgroundPointerDown}
          onContextMenu={(e) => {
            e.preventDefault();
            // 터치 꾹 누르기는 영역 고르기 (메뉴 없음)
            if (!onStageMenu || markMode || gestureRef.current?.touch) return;
            onStageMenu(toView(toStagePoint(svgRef.current, e.clientX, e.clientY)), e.clientX, e.clientY);
          }}
        />
        {frontRect ? (
          <g pointerEvents="none">
            <rect x={frontRect.x} y={frontRect.y} width={frontRect.w} height={frontRect.h} className="fmStage__front" />
            {floorLabel ? (
              <text
                x={floorLabel.x}
                y={floorLabel.y}
                className="fmStage__frontLabel"
                textAnchor="middle"
                dominantBaseline="central"
                transform={floorLabel.vertical ? `rotate(-90 ${floorLabel.x} ${floorLabel.y})` : undefined}
              >
                무대 아래
              </text>
            ) : null}
          </g>
        ) : null}
        <polygon points={outline} className="fmStage__floor" pointerEvents="none" />
        {distLine ? (
          <line
            x1={distLine[0].x}
            y1={distLine[0].y}
            x2={distLine[1].x}
            y2={distLine[1].y}
            className="fmStage__distLine"
            pointerEvents="none"
          />
        ) : null}
        <g>{distMarks}</g>
        <g pointerEvents="none">
          {gridLines}
          <line x1={centerA.x} y1={centerA.y} x2={centerB.x} y2={centerB.y} className="fmStage__center" />
          <text
            x={toView({ x: width / 2, y: 0 }).x}
            y={flipped ? bounds.y0 - AUDIENCE_GAP * 0.62 : bounds.y1 + AUDIENCE_GAP * 0.62}
            className="fmStage__audience"
          >
            관객
          </text>
          <text x={bounds.x0} y={flipped ? bounds.y1 + PAD * 0.65 : bounds.y0 - PAD * 0.35} className="fmStage__size">
            {width} × {depth}칸{t ? ` · 돌출 ${t.width}×${t.depth}칸` : ""}
            {mirrored ? " · 좌우 반전" : ""}
          </text>
        </g>

        {/* 바닥 마킹: 무대 위 · 사람 아래 */}
        <g className="fmMarks" pointerEvents={markMode ? undefined : "none"}>
          {marks.map((mark) => {
            const p = toView(mark);
            const selected = markMode && mark.id === selectedMarkId;
            const obj = markObject(mark);
            return (
              <g
                key={mark.id}
                transform={`translate(${p.x} ${p.y}) rotate(${(mirrored ? -1 : 1) * (mark.rot || 0) + (flipped ? 180 : 0)})`}
                className={`fmMark${selected ? " fmMark--selected" : ""}`}
                onPointerDown={(e) => {
                  if (!markMode || e.button !== 0) return;
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  markDragRef.current = { id: mark.id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
                  onMarkSelect?.(mark.id);
                }}
                onPointerMove={(e) => {
                  const drag = markDragRef.current;
                  if (!drag || drag.pointerId !== e.pointerId) return;
                  if (!drag.moved) {
                    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_THRESHOLD_PX) return;
                    drag.moved = true;
                    onMarkMove?.(mark.id, null, "start");
                  }
                  onMarkMove?.(mark.id, toView(toStagePoint(svgRef.current, e.clientX, e.clientY)), "move");
                }}
                onPointerUp={(e) => {
                  const drag = markDragRef.current;
                  if (!drag || drag.pointerId !== e.pointerId) return;
                  markDragRef.current = null;
                  if (drag.moved) onMarkMove?.(mark.id, null, "end");
                }}
                onPointerCancel={() => {
                  const drag = markDragRef.current;
                  markDragRef.current = null;
                  if (drag?.moved) onMarkMove?.(drag.id, null, "end");
                }}
              >
                {markMode ? <circle r={0.32} className="fmMark__hit" /> : null}
                {selected ? (
                  obj ? (
                    <rect x={-obj.w / 2 - 0.08} y={-obj.d / 2 - 0.08} width={obj.w + 0.16} height={obj.d + 0.16} rx={0.08} className="fmMark__ring" />
                  ) : (
                    <circle r={0.3} className="fmMark__ring" />
                  )
                ) : null}
                <MarkGlyph shape={mark.shape} color={mark.color} size={mark.size} />
              </g>
            );
          })}
        </g>

        <g pointerEvents="none">
          {nextPaths.map(({ id, from: rawFrom, to: rawTo, selected, color }) => {
            const g = curveGeometry(
              toView(rawFrom),
              toView(rawTo),
              viewControls(toView, rawFrom, rawTo, nextCurves?.[id]),
              nextFrom ? nextStart : 0,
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
            const g = curveGeometry(toView(rawFrom), toView(rawTo), viewControls(toView, rawFrom, rawTo, prevCurves?.[id]));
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

        {/* 동선 위 원: 끌면 휘고, 꾹 누르면 점 1개 → 점 2개 → 곧게 */}
        {curveHandles.length > 0 ? (
          <g>
            {curveHandles.map((handle) => (
              <g
                key={handle.key}
                className={`fmStage__bend${handle.curved ? " fmStage__bend--curved" : ""}`}
                style={{ color: handle.color }}
                onPointerDown={(e) => handleCurvePointerDown(e, handle)}
              >
                <circle cx={handle.peak.x} cy={handle.peak.y} r={0.22} className="fmStage__bendHit" />
                <circle cx={handle.peak.x} cy={handle.peak.y} r={0.075} className="fmStage__bendDot" />
                <title>
                  {handle.two ? "끌어서 동선 휘기 · 꾹 누르면 곧게" : "끌어서 동선 휘기 · 꾹 누르면 점 2개로"}
                </title>
              </g>
            ))}
          </g>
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

        {dancers.map((dancer, index) => {
          const p = toView(positionOf(dancer.id));
          const selected = selectedIds.has(dancer.id);
          return (
            <g
              key={dancer.id}
              style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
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
              <text className="fmDancer__name" y={DANCER_RADIUS + 0.33}>
                {dancer.name}
              </text>
              {selected ? (
                // 고른 사람: 보는 쪽 화살표 + 오른쪽에 세로로 몸 높이 점 4개, 위부터 채움 (서기 1 · 숙이기 2 · 앉기 3 · 눕기 4개 채움)
                <g className="fmDancer__pose" aria-hidden="true">
                  {(() => {
                    const d = viewDir(positions[dancer.id]?.facing ?? 0);
                    const n = { x: -d.y, y: d.x };
                    const r0 = DANCER_RADIUS + 0.06;
                    const r1 = DANCER_RADIUS + 0.22;
                    return (
                      <polygon
                        className="fmDancer__arrow"
                        points={`${d.x * r1},${d.y * r1} ${d.x * r0 + n.x * 0.1},${d.y * r0 + n.y * 0.1} ${d.x * r0 - n.x * 0.1},${d.y * r0 - n.y * 0.1}`}
                      />
                    );
                  })()}
                  {[0, 1, 2, 3].map((k) => (
                    <circle
                      key={k}
                      className={`fmDancer__lvl${k <= Math.round(positions[dancer.id]?.level || 0) ? " fmDancer__lvl--on" : ""}`}
                      cx={DANCER_RADIUS + 0.3}
                      cy={(k - 1.5) * 0.13}
                      r={0.045}
                    />
                  ))}
                </g>
              ) : null}
            </g>
          );
        })}
        {ringEl}
      </svg>
      {ring && facingPanel ? (
        <div
          ref={panelRef}
          className="fmFacingPanel"
          style={{ visibility: "hidden" }}
          data-anchor={`${toView(ring.c).x},${toView(ring.c).y},${ring.radius}`}
        >
          {facingPanel}
        </div>
      ) : null}

      {zoomTarget ? createPortal(zoomEl, zoomTarget) : zoomEl}
    </div>
  );
};

export default FormationStage;
