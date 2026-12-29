import React, { useEffect, useLayoutEffect, useRef } from "react";
import useEvent from "../../../hooks/useEvent";
import { isReducedMotion } from "../../../utils/jelly";
import { GOO_RIDER, GOO_START, gooEyes, gooPath, gooRider, gooStep, gooTrim, hasTrim, rimAt } from "./goo";
import { TRIM, boxFor } from "./gooTrims";
import JellyBody, { DARK } from "./JellyBody";

const NONE = { x: 0, y: 0, w: 0, h: 0, r: 0 };
const IDLE = { no: 0, job: 0, wave: 0, kind: "hide", box: NONE, at: 0, still: false };

/**
 * 녹아서 요소의 테두리를 감싼 젤리. 다음 요소로는 고리인 채로 옮겨 간다.
 * 모양은 프레임마다 계산해(goo.js) 다시 그리지 않고 바로 적고, 다 멎으면 계산도 멈춘다.
 *
 * target: { box, side: "top" | "bottom", fx } 감쌀 테두리와 눈이 있는 혹의 자리. 없으면 풀린다 · ripples: 바뀔 때마다 물결친다
 */
const GooRing = ({ color, figure, look, target, ripples }) => {
  const boxRef = useRef(null);
  const ringRef = useRef(null);
  const trimRef = useRef(null);
  const eyesRef = useRef(null);
  const riderRef = useRef(null);
  const goo = useRef(GOO_START);
  const order = useRef(IDLE);
  const frame = useRef(0);
  // 푸딩은 혹이 되고, 다른 캐릭터는 제 모습으로 올라앉는다
  const ridden = figure !== "pudding";

  const draw = useEvent(() => {
    const now = goo.current;
    const box = boxRef.current;
    if (!box) return;
    const [x, y] = now.p;
    box.style.opacity = now.on ? 1 : 0;
    box.style.transform = `translate(${x}px, ${y}px)`;
    ringRef.current.setAttribute("d", gooPath(now, look, ridden));
    trimRef.current?.setAttribute("d", gooTrim(now, look));
    eyesRef.current?.setAttribute("d", gooEyes(now));
    if (!riderRef.current) return;
    const [rx, ry, sx, sy] = gooRider(now, look);
    riderRef.current.style.transform = `translate(${rx}px, ${ry}px) scale(${sx}, ${sy})`;
  });
  // 색 · 캐릭터 · 테두리를 바꾸면 멎어 있어도 다시 그린다
  useLayoutEffect(draw, [draw, look, figure]);

  const tell = useEvent((next) => {
    const { no } = order.current;
    order.current = { ...order.current, ...next, no: no + 1, still: isReducedMotion() };
    if (frame.current) return;
    let last = 0;
    const run = (time) => {
      const before = goo.current;
      goo.current = gooStep(before, order.current, last ? time - last : 16);
      last = time;
      if (goo.current !== before) draw();
      frame.current = goo.current.live ? requestAnimationFrame(run) : 0;
    };
    frame.current = requestAnimationFrame(run);
  });
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  useEffect(() => {
    const { kind, job } = order.current;
    if (!target) {
      if (kind === "wrap") tell({ kind: "out", job: job + 1 });
      return;
    }
    const box = boxFor(target.box, look);
    tell({ kind: "wrap", job: job + 1, box, at: rimAt(box, target.side, target.fx) });
  }, [target, look, tell]);
  const seen = useRef(ripples);
  useEffect(() => {
    if (ripples === seen.current) return;
    seen.current = ripples;
    if (order.current.kind === "wrap") tell({ wave: ripples });
  }, [ripples, tell]);

  const pen = TRIM[look];
  return (
    <div ref={boxRef} className="fmGoo">
      <svg className="fmGoo__art" width="1" height="1">
        <path ref={ringRef} fill={color} fillRule="evenodd" />
        {hasTrim(look) ? (
          <path ref={trimRef} fill="none" stroke={pen.color ?? color} strokeWidth={pen.width} strokeOpacity={pen.opacity} strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
        {ridden ? null : <path ref={eyesRef} fill="none" stroke={DARK} strokeWidth={4} strokeLinecap="round" />}
      </svg>
      {ridden ? (
        <div ref={riderRef} className="fmGoo__rider">
          <JellyBody size={GOO_RIDER} color={color} figure={figure} />
        </div>
      ) : null}
    </div>
  );
};

export default GooRing;
