import { useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import { isTwoPointCurve } from "../model/formationModel";
import { DRAG_THRESHOLD_PX, rectFrom, toStagePoint, unitsPerPixel } from "./geometry";

/** 이만큼 누르고 있으면: 사람은 메뉴, 빈 곳은 영역 고르기, 동선 위 원은 점 1개 ↔ 2개 */
const LONG_PRESS_MS = 500;

/**
 * 무대 위 누르기 · 끌기.
 * - 사람 누르기: 선택 (Shift·Ctrl·⌘ 또는 다중 선택 모드면 더하기/빼기) · 끌기: 선택된 사람들을 함께 옮김
 * - 사람 꾹 누르기 · 우클릭: 메뉴
 * - 빈 곳 끌기: 화면 이동 · 꾹 누른 다음 끌기 또는 Shift·Ctrl 끌기: 상자 안의 사람 선택 · 누르기: 선택 해제
 * - 두 손가락: 화면 이동 + 확대 · 휠 버튼 끌기: 화면 이동
 *
 * viewer: useStageView 의 것 · 나머지는 FormationStage 가 받은 그대로
 */
export function useStageGestures({
  svgRef,
  viewer,
  layout,
  frames,
  dancers,
  selectedIds,
  drag,
  curve,
  multiSelectMode,
  markMode,
  onSelectionChange,
  onDancerMenu,
  onStageMenu,
  onMarkAdd,
}) {
  const gestureRef = useRef(null);
  const { touchesRef, panBy, startPinch } = viewer;
  const { toView, flipped, mirrored, center } = layout;
  const [marquee, setMarquee] = useState(null);
  // 꾹 눌러 영역 고르기가 준비된 자리 (표시용)
  const [armedAt, setArmedAt] = useState(null);

  /** 누른 곳의 화면 좌표 (무대 단위 m) */
  const viewPointAt = (event) => toStagePoint(svgRef.current, event.clientX, event.clientY);

  const isAdditive = (event) => multiSelectMode || event.shiftKey || event.ctrlKey || event.metaKey;

  /** 누르기 시작. onLongPress: 움직이지 않고 LONG_PRESS_MS 동안 누르고 있을 때 */
  const begin = (event, gesture, onLongPress) => {
    const g = {
      ...gesture,
      startClient: { x: event.clientX, y: event.clientY },
      moved: false,
      longPressed: false,
      pressTimer: null,
    };
    gestureRef.current = g;
    if (onLongPress) {
      g.pressTimer = window.setTimeout(() => {
        if (gestureRef.current !== g || g.moved) return;
        navigator.vibrate?.(12);
        onLongPress(g);
      }, LONG_PRESS_MS);
    }
    svgRef.current.setPointerCapture(event.pointerId);
  };

  /** 진행 중인 선택·끌기를 멈춘다 (두 번째 손가락이 닿았을 때 등) */
  const abort = () => {
    const gesture = gestureRef.current;
    window.clearTimeout(gesture?.pressTimer);
    if (gesture?.kind === "dancer" && gesture.moved) gesture.drag?.onEnd();
    if (gesture?.kind === "curve" && gesture.moved) gesture.curve.onEnd();
    if (gesture?.kind === "marquee") setMarquee(null);
    setArmedAt(null);
    gestureRef.current = null;
  };

  // 화면 이동(두 손가락·휠 버튼)은 사람·빈 곳 처리보다 먼저 가로챈다
  const onPointerDownCapture = (event) => {
    if (event.pointerType === "touch") {
      touchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touchesRef.current.size >= 2) {
        event.stopPropagation();
        abort();
        svgRef.current.setPointerCapture(event.pointerId);
        if (touchesRef.current.size === 2) gestureRef.current = { kind: "pinch", follow: startPinch() };
      }
      return;
    }
    if (event.button === 1) {
      event.preventDefault();
      event.stopPropagation();
      abort();
      beginPan(event);
      svgRef.current.setPointerCapture(event.pointerId);
    }
  };

  const beginPan = (event) => {
    gestureRef.current = {
      kind: "pan",
      last: { x: event.clientX, y: event.clientY },
      scale: unitsPerPixel(svgRef.current),
    };
  };

  const pressDancer = useEvent((event, dancerId) => {
    if (event.button !== 0) return;
    event.stopPropagation();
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

    const { clientX, clientY } = event;
    begin(
      event,
      {
        kind: "dancer",
        dancerId,
        ids: [...next],
        startPoint: viewPointAt(event),
        // 끄는 사이 재생을 시작해 못 고치게 되어도 끝까지 마치게 갖고 있는다
        drag: toggledOff ? null : drag,
        // 여러 명이 선택된 상태에서 한 명을 그냥 누르면(끌지 않으면) 그 사람만 남긴다
        narrowOnTap: !additive && selectedIds.has(dancerId) && selectedIds.size > 1,
      },
      onDancerMenu &&
        ((g) => {
          g.longPressed = true;
          onDancerMenu(g.ids.length > 0 ? g.ids : [dancerId], clientX, clientY);
        }),
    );
  });

  const openDancerMenu = useEvent((event, dancerId) => {
    event.preventDefault();
    if (!onDancerMenu) return;
    const ids = selectedIds.has(dancerId) ? [...selectedIds] : [dancerId];
    if (!selectedIds.has(dancerId)) onSelectionChange(new Set(ids));
    onDancerMenu(ids, event.clientX, event.clientY);
  });

  /** 동선 위 원 잡기 → 끌어서 휘기. a, b 는 저장 좌표 */
  const pressCurve = useEvent((event, { which, id, a, b, slot, bend }) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const two = isTwoPointCurve(bend);
    const t = !two ? 0.5 : slot === 0 ? 1 / 3 : 2 / 3;
    begin(
      event,
      {
        kind: "curve",
        curve,
        which,
        dancerId: id,
        slot,
        bend,
        mid: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
      },
      (g) => {
        g.longPressed = true;
        if (two) g.curve.onReset(which, id);
        else g.curve.onSplit(which, id);
      },
    );
  });

  const onBackgroundPointerDown = (event) => {
    if (event.button !== 0) return;
    if (markMode) {
      // 마킹 편집: 빈 곳 누르기 = 마킹 추가 (고른 마킹이 있으면 먼저 고르기만 푼다)
      onMarkAdd?.(toView(viewPointAt(event)));
      return;
    }
    // 빈 곳 끌기 = 화면 이동. Shift · Ctrl 끌기, 꾹 누른 다음 끌기 = 영역 고르기 (armed)
    const panFirst = !(event.shiftKey || event.ctrlKey || event.metaKey);
    begin(
      event,
      {
        kind: "marquee",
        additive: isAdditive(event),
        startPoint: viewPointAt(event),
        touch: event.pointerType === "touch",
        panFirst,
        armed: false,
      },
      panFirst &&
        ((g) => {
          g.armed = true;
          setArmedAt(g.startPoint);
        }),
    );
  };

  /** 무대 메뉴는 오른쪽 클릭만 (터치 꾹 누르기는 영역 고르기) */
  const onBackgroundContextMenu = (event) => {
    event.preventDefault();
    if (!onStageMenu || markMode || gestureRef.current?.touch) return;
    onStageMenu(toView(viewPointAt(event)), event.clientX, event.clientY);
  };

  const onPointerMove = (event) => {
    if (event.pointerType === "touch" && touchesRef.current.has(event.pointerId)) {
      touchesRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    const gesture = gestureRef.current;
    if (!gesture) return;

    if (gesture.kind === "pinch") {
      gesture.follow();
      return;
    }
    if (gesture.kind === "pan") {
      panBy(event.clientX - gesture.last.x, event.clientY - gesture.last.y, gesture.scale);
      gesture.last = { x: event.clientX, y: event.clientY };
      return;
    }

    if (gesture.longPressed) return; // 메뉴를 띄웠으면 끌지 않는다
    if (!gesture.moved) {
      const dx = event.clientX - gesture.startClient.x;
      const dy = event.clientY - gesture.startClient.y;
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      gesture.moved = true;
      window.clearTimeout(gesture.pressTimer);
      // 빈 곳을 바로 끌면 화면 이동 (꾹 누른 다음이면 아래로 내려가 영역 고르기)
      if (gesture.kind === "marquee" && gesture.panFirst && !gesture.armed) {
        beginPan(event);
        panBy(dx, dy, gestureRef.current.scale);
        return;
      }
      if (gesture.armed) setArmedAt(null);
      if (gesture.kind === "dancer") gesture.drag?.onStart(gesture.ids);
      if (gesture.kind === "curve") gesture.curve.onStart();
    }

    const point = viewPointAt(event);
    if (gesture.kind === "curve") {
      const stored = toView(point); // 뒤집기는 자기 자신이 역함수
      const dx = stored.x - gesture.mid.x;
      const dy = stored.y - gesture.mid.y;
      let bend = { dx, dy };
      if (isTwoPointCurve(gesture.bend)) {
        bend = gesture.slot === 0 ? { ...gesture.bend, dx, dy } : { ...gesture.bend, dx2: dx, dy2: dy };
      }
      gesture.curve.onMove(gesture.which, gesture.dancerId, bend);
    } else if (gesture.kind === "dancer") {
      if (!gesture.drag) return;
      const sign = flipped ? -1 : 1;
      const signX = mirrored ? -sign : sign;
      gesture.drag.onMove(
        { dx: (point.x - gesture.startPoint.x) * signX, dy: (point.y - gesture.startPoint.y) * sign },
        gesture.dancerId,
        gesture.ids,
      );
    } else {
      setMarquee(rectFrom(gesture.startPoint, point));
    }
  };

  const finish = (event, cancelled) => {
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
    window.clearTimeout(gesture.pressTimer);
    if (gesture.kind === "pan") return;
    if (gesture.kind === "curve") {
      if (gesture.moved) gesture.curve.onEnd();
      return;
    }
    if (gesture.kind === "dancer") {
      if (gesture.longPressed) return;
      if (gesture.moved && gesture.drag) gesture.drag.onEnd();
      else if (!cancelled && !gesture.moved && gesture.narrowOnTap) onSelectionChange(new Set([gesture.dancerId]));
      return;
    }

    setMarquee(null);
    setArmedAt(null);
    if (cancelled) return;
    if (!gesture.moved) {
      // 그냥 누르면 선택 해제. 꾹 누르고 그대로 떼면 아무것도 안 한다
      if (!gesture.armed && !gesture.additive) onSelectionChange(new Set());
      return;
    }
    const box = rectFrom(gesture.startPoint, viewPointAt(event));
    const { positions } = frames.get();
    const inside = dancers
      .filter((d) => {
        const p = toView(positions[d.id] ?? center);
        return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
      })
      .map((d) => d.id);
    onSelectionChange(new Set(gesture.additive ? [...selectedIds, ...inside] : inside));
  };

  return {
    marquee,
    armedAt,
    viewPointAt,
    pressDancer,
    openDancerMenu,
    pressCurve,
    /** 무대 전체(svg)에 단다 */
    surface: {
      onPointerDownCapture,
      onPointerMove,
      onPointerUp: (event) => finish(event, false),
      onPointerCancel: (event) => finish(event, true),
      onAuxClick: (event) => event.preventDefault(),
    },
    /** 빈 곳에 단다 */
    background: { onPointerDown: onBackgroundPointerDown, onContextMenu: onBackgroundContextMenu },
  };
}
