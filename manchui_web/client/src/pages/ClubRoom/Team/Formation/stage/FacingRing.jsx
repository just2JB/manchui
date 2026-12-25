import React, { useLayoutEffect, useRef, useState } from "react";
import { placePanel } from "../model/placePanel";

/**
 * 3D 설정: 고른 사람들 둘레의 원. 손잡이를 돌려 보는 쪽을 정한다 (45° 단위).
 * ring: geometry.js 의 ringAround() · facing: 지금 방향 (여럿이 서로 다르면 null) · viewPointAt(event): 누른 곳의 화면 좌표
 */
const FacingRing = ({ ring, facing, layout, viewPointAt, onRotate }) => {
  const { toView, viewDir } = layout;
  const pointerRef = useRef(null);
  // 원을 잡고 있는 손가락 · 마우스 자리 (가운데에서 선을 이어 잡힌 것을 보여 준다)
  const [touch, setTouch] = useState(null);

  const turn = (e) => {
    const p = viewPointAt(e);
    setTouch(p);
    const q = toView(p);
    const deg = (Math.atan2(q.x - ring.c.x, q.y - ring.c.y) * 180) / Math.PI;
    onRotate((((Math.round(deg / 45) * 45) % 360) + 360) % 360, "move");
  };
  const down = (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointerRef.current = e.pointerId;
    onRotate(null, "start");
    turn(e);
  };
  const move = (e) => {
    if (pointerRef.current === e.pointerId) turn(e);
  };
  const up = (e) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    setTouch(null);
    onRotate(null, "end");
  };
  const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };

  const c = toView(ring.c);
  const onRing = (deg) => {
    const d = viewDir(deg);
    return { x: c.x + d.x * ring.radius, y: c.y + d.y * ring.radius };
  };
  const knob = onRing(facing ?? 0);
  return (
    <g className={`fmFacingRing${touch ? " fmFacingRing--active" : ""}`}>
      <circle cx={c.x} cy={c.y} r={ring.radius} className="fmFacingRing__band" />
      {touch ? (
        <>
          <line x1={c.x} y1={c.y} x2={touch.x} y2={touch.y} className="fmFacingRing__pull" />
          <circle cx={touch.x} cy={touch.y} r={0.13} className="fmFacingRing__finger" />
        </>
      ) : null}
      {Array.from({ length: 8 }, (_, k) => {
        const t = onRing(k * 45);
        return <circle key={k} cx={t.x} cy={t.y} r={0.06} className="fmFacingRing__tick" />;
      })}
      <line x1={c.x} y1={c.y} x2={knob.x} y2={knob.y} className="fmFacingRing__spoke" />
      <circle
        cx={knob.x}
        cy={knob.y}
        r={touch ? 0.24 : 0.17}
        className={`fmFacingRing__knob${facing == null ? " fmFacingRing__knob--mixed" : ""}`}
      />
      {/* 잡는 곳: 원 둘레 전체 */}
      <circle cx={c.x} cy={c.y} r={ring.radius} className="fmFacingRing__hit" {...handlers} />
      <circle cx={knob.x} cy={knob.y} r={0.3} className="fmFacingRing__hit fmFacingRing__hit--knob" {...handlers} />
    </g>
  );
};

/**
 * 방향 원 둘레에 띄우는 창 (원 · 사람을 가리지 않게).
 * 화면 이동 · 확대 · 창 크기가 바뀌어도 따라가게 매 프레임 확인하고, 바뀐 것이 있을 때만 옮긴다
 */
export const FacingPanel = ({ ring, layout, svgRef, hostRef, children }) => {
  const panelRef = useRef(null);
  const c = layout.toView(ring.c);
  const anchorRef = useRef(null);
  useLayoutEffect(() => {
    anchorRef.current = [c.x, c.y, ring.radius];
  });
  useLayoutEffect(() => {
    let raf = 0;
    let last = "";
    const place = () => {
      raf = requestAnimationFrame(place);
      const panel = panelRef.current;
      const host = hostRef.current;
      const ctm = svgRef.current?.getScreenCTM();
      if (!panel || !host || !ctm) return;
      const [ax, ay, ar] = anchorRef.current;
      const rect = host.getBoundingClientRect();
      const key = [ax, ay, ar, ctm.a, ctm.e, ctm.f, rect.left, rect.top, rect.width, rect.height, panel.offsetWidth, panel.offsetHeight].join();
      if (key === last) return;
      last = key;
      const pt = new DOMPoint(ax, ay).matrixTransform(ctm);
      const r = ar * Math.hypot(ctm.a, ctm.b);
      const x = pt.x - rect.left;
      const y = pt.y - rect.top;
      placePanel(panel, host, { x0: x - r, y0: y - r, x1: x + r, y1: y + r });
    };
    place();
    return () => cancelAnimationFrame(raf);
  }, [svgRef, hostRef]);
  return (
    <div ref={panelRef} className="fmFacingPanel" style={{ visibility: "hidden" }}>
      {children}
    </div>
  );
};

export default FacingRing;
