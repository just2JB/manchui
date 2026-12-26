import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";

/** 확대 정도: 1ms 가 몇 px 인지. 1초 = 8px ~ 240px, 처음에는 40px */
const ZOOM_MIN = 0.008;
const ZOOM_MAX = 0.24;
const ZOOM_FIRST = 0.04;
const ZOOM_STEP = 1.4;
const ZOOM_STORAGE_KEY = "manchui.formation.timelineZoom";

const clampZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(z) || ZOOM_FIRST));

function readZoom() {
  try {
    return clampZoom(window.localStorage.getItem(ZOOM_STORAGE_KEY) ?? ZOOM_FIRST);
  } catch {
    return ZOOM_FIRST;
  }
}

/**
 * 타임라인의 스크롤 = 재생 위치 (가운데 선이 지금). 시간이 흐르면 스크롤을 맞추고, 사용자가 밀면 onScrub(ms) 으로 알린다.
 * 세로 휠 · 마우스 끌기로도 밀고, Ctrl+휠 · 두 손가락 벌리기로 확대한다.
 * time: 재생 위치 시계 · pressRef: 지금 누르고 있는 카드 (꾹 눌러 옮기는 중이면 스크롤하지 않는다)
 */
export function useTimelineScroll({ time, pressRef, onScrub }) {
  const scrollRef = useRef(null);
  const [halfWidth, setHalfWidth] = useState(0);
  const [pxPerMs, setPxPerMs] = useState(readZoom);
  const zoomRef = useRef(pxPerMs);
  const scrub = useEvent(onScrub);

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

  // 앞뒤 여백 = 화면 반 폭 → 시간 0 과 끝이 가운데 선까지 온다
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const update = () => setHalfWidth(Math.round(el.clientWidth / 2));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // 재생 중에는 프레임마다 돈다: 지금 스크롤을 매번 DOM 에서 읽으면 배치를 새로 셈하므로 알고 있는 값과 견준다
  const leftRef = useRef(0);
  // 우리가 옮긴 스크롤. 사용자가 민 것과 구분한다
  const ownLeftRef = useRef(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const follow = () => {
      // 화면의 한 점씩 옮긴다: 1px 이 넘을 때까지 모아 두면 재생할 때 뚝뚝 끊겨 보인다
      const dots = window.devicePixelRatio || 1;
      const left = Math.round(time.get() * pxPerMs * dots) / dots;
      if (Math.abs(leftRef.current - left) < 0.5 / dots) return;
      leftRef.current = left;
      ownLeftRef.current = left;
      el.scrollLeft = left;
    };
    leftRef.current = el.scrollLeft;
    follow();
    return time.subscribe(follow);
  }, [time, pxPerMs, halfWidth]);

  const onScroll = () => {
    const el = scrollRef.current;
    // 숨겨질 때(display: none) 브라우저가 스크롤을 0으로 돌리는 것은 사용자가 끈 게 아니다 → 첫 대형으로 튀지 않게
    if (el.clientWidth === 0) return;
    const left = el.scrollLeft;
    const own = ownLeftRef.current;
    leftRef.current = left;
    ownLeftRef.current = null;
    if (own != null && Math.abs(left - own) <= 1.5) return;
    scrub(Math.max(0, left / pxPerMs));
  };

  useEffect(() => {
    const el = scrollRef.current;
    const onWheel = (event) => {
      const unit = event.deltaMode === 1 ? 16 : 1;
      // Ctrl+휠 · 트랙패드 핀치: 확대·축소 (재생 위치는 가운데에 그대로)
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        zoomTo(zoomRef.current * Math.exp(-event.deltaY * unit * 0.01));
        return;
      }
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY * unit;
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
      onMouseUp();
      el.removeEventListener("pointerdown", onMouseDown);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [zoomTo, pressRef]);

  return {
    scrollRef,
    onScroll,
    halfWidth,
    pxPerMs,
    zoomIn: () => zoomTo(zoomRef.current * ZOOM_STEP),
    zoomOut: () => zoomTo(zoomRef.current / ZOOM_STEP),
    canZoomIn: pxPerMs < ZOOM_MAX - 1e-4,
    canZoomOut: pxPerMs > ZOOM_MIN + 1e-4,
  };
}
