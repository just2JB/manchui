import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toStagePoint, unitsPerPixel } from "./geometry";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 5;
const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** 무대 전체가 보이는 화면 */
const wholeStage = ({ base }) => ({ cx: base.x + base.w / 2, cy: base.y + base.h / 2, zoom: 1 });

/** 무대 점 anchor 가 화면의 (clientX, clientY) 에 오는 화면. scale: 화면 1px 이 무대 몇 m 인지 */
function holding(svg, anchor, clientX, clientY, zoom, scale) {
  const rect = svg.getBoundingClientRect();
  return {
    zoom,
    cx: anchor.x - (clientX - (rect.left + rect.width / 2)) * scale,
    cy: anchor.y - (clientY - (rect.top + rect.height / 2)) * scale,
  };
}

/**
 * 무대의 보이는 영역: 가운데 좌표 + 배율.
 * - 트랙패드 두 손가락 스와이프(휠): 이동 / 핀치(Ctrl+휠): 확대·축소
 * - 손가락 이동 · 핀치와 휠 버튼 끌기는 useStageGestures 가 panBy · startPinch 로 한다
 * touchesRef: 무대에 닿아 있는 손가락 자리 (pointerId → 화면 px)
 */
export function useStageView(svgRef, layout) {
  const touchesRef = useRef(new Map());
  const [view, setView] = useState(() => wholeStage(layout));
  // 무대 크기 · 보는 쪽이 바뀌면 처음 화면으로
  const [layoutKey, setLayoutKey] = useState(layout.key);
  if (layoutKey !== layout.key) {
    setLayoutKey(layout.key);
    setView(wholeStage(layout));
  }
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  /** 화면 (clientX, clientY) 의 무대 점이 그대로 있도록 배율을 바꾼다 */
  const zoomAround = useCallback(
    (nextZoom, clientX, clientY) => {
      const svg = svgRef.current;
      if (!svg) return;
      const now = viewRef.current;
      const zoom = clampZoom(nextZoom);
      if (zoom === now.zoom) return;
      const scale = (unitsPerPixel(svg) * now.zoom) / zoom;
      setView(holding(svg, toStagePoint(svg, clientX, clientY), clientX, clientY, zoom, scale));
    },
    [svgRef],
  );

  /** 화면 가운데를 그대로 두고 배율을 factor 배로 */
  const zoomBy = useCallback(
    (factor) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      zoomAround(viewRef.current.zoom * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
    },
    [svgRef, zoomAround],
  );

  /** 화면을 dx, dy (px) 만큼 끈다 */
  const panBy = useCallback((dx, dy, scale) => {
    setView((v) => ({ ...v, cx: v.cx - dx * scale, cy: v.cy - dy * scale }));
  }, []);

  /** 두 손가락 이동 + 확대: 시작할 때의 두 손가락을 기억하고, 돌려준 함수를 움직일 때마다 부른다 */
  const startPinch = useCallback(() => {
    const svg = svgRef.current;
    const middle = () => {
      const [a, b] = [...touchesRef.current.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    const from = middle();
    const anchor = toStagePoint(svg, from.x, from.y);
    const startZoom = viewRef.current.zoom;
    const startScale = unitsPerPixel(svg);
    return () => {
      if (touchesRef.current.size < 2) return;
      const to = middle();
      const zoom = clampZoom((startZoom * to.dist) / from.dist);
      setView(holding(svg, anchor, to.x, to.y, zoom, (startScale * startZoom) / zoom));
    };
  }, [svgRef]);

  const reset = useCallback(() => setView(wholeStage(layout)), [layout]);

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
      panBy(-event.deltaX * unit, -event.deltaY * unit, unitsPerPixel(svg));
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
  }, [svgRef, zoomAround, panBy]);

  const whole = wholeStage(layout);
  const w = layout.base.w / view.zoom;
  const h = layout.base.h / view.zoom;
  return {
    zoom: view.zoom,
    /** 크기는 그대로인데 옆으로 밀려 있다 */
    panned: view.zoom === 1 && Math.hypot(view.cx - whole.cx, view.cy - whole.cy) > 0.01,
    viewBox: `${view.cx - w / 2} ${view.cy - h / 2} ${w} ${h}`,
    touchesRef,
    zoomBy,
    panBy,
    startPinch,
    reset,
  };
}
