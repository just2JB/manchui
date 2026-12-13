import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import "./Splash.css";

/** 너무 빨리 사라지면 깜빡이는 것처럼 보여서 최소한 이만큼은 보여 준다 */
const MIN_SHOW_MS = 500;
/** 배경을 이만큼의 가로줄로 나눠 한 줄씩 지운다 */
const STRIPS = 56;
const FLY_S = 0.5;
const STRIP_GAP_S = 0.005;
/** 줄 하나: 반투명으로 먼저 바뀌었다가 → 옆으로 튀며 사라짐 */
const STRIP_S = 0.18;
/** 지워지는 동안 번쩍이는 얇은 빨간 줄 */
const SLICES = 14;
const GLITCH_S = (STRIPS - 1) * STRIP_GAP_S + STRIP_S;
const RED = "#5a0006";
const INK = "#0b0b0b";

/** 줄이 사라지는 순서: 위에서 아래로 가되 조금씩 섞는다 */
const makeOrder = () =>
  Array.from({ length: STRIPS }, (_, i) => ({ i, key: i + (Math.random() - 0.5) * 6 }))
    .sort((a, b) => a.key - b.key)
    .reduce((order, item, rank) => {
      order[item.i] = rank;
      return order;
    }, []);

/**
 * 첫 화면 스플래시: 배경(WebGL)과 글꼴이 준비될 때까지 로고와 막대를 보여 준다.
 * 준비되면 로고가 첫 화면 로고 자리로 날아가 붙고, 바탕이 가로줄 단위로 글리치처럼 지워진다.
 * - ready: 기다리던 것이 다 준비됨
 * - targetSelector: 로고가 날아가 붙을 첫 화면 로고
 * - onLeave: 바탕이 지워지기 시작할 때 (첫 화면 로고·글자를 보이게)
 * - onDone: 다 지워졌을 때 (스플래시를 화면에서 뺀다)
 */
const Splash = ({ ready, targetSelector, onLeave, onDone }) => {
  const [minShown, setMinShown] = useState(false);
  /** idle → fly(로고 이동) → glitch(바탕 지움) */
  const [phase, setPhase] = useState("idle");
  const [flyTo, setFlyTo] = useState(null);
  const logoRef = useRef(null);
  const order = useMemo(makeOrder, []);
  const jitter = useMemo(
    () => Array.from({ length: STRIPS }, () => (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 60)),
    [],
  );
  /** 사라지기 직전 빨갛게 번쩍이는 줄 (셋 중 하나쯤) */
  const redFlash = useMemo(() => Array.from({ length: STRIPS }, () => Math.random() < 0.25), []);
  const slices = useMemo(
    () =>
      Array.from({ length: SLICES }, () => ({
        top: Math.random() * 100,
        height: 1 + Math.round(Math.random() * 3),
        left: Math.random() * 60,
        width: 15 + Math.random() * 70,
        shift: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 40),
        delay: Math.random() * GLITCH_S * 0.85,
      })),
    [],
  );

  useEffect(() => {
    const id = window.setTimeout(() => setMinShown(true), MIN_SHOW_MS);
    return () => window.clearTimeout(id);
  }, []);

  // 스플래시가 떠 있는 동안은 스크롤을 막는다
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    const prevGutter = root.style.scrollbarGutter;
    // 스크롤바 자리는 남겨 둔다: 없어졌다 생기면 화면 폭이 바뀌어 끝날 때 한 번 출렁인다
    root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
      root.style.scrollbarGutter = prevGutter;
    };
  }, []);

  // 준비되면 첫 화면 로고 자리를 재서 그쪽으로 날아간다
  useEffect(() => {
    if (!ready || !minShown || phase !== "idle") return;
    const from = logoRef.current?.getBoundingClientRect();
    const to = targetSelector ? document.querySelector(targetSelector)?.getBoundingClientRect() : null;
    if (from && to && to.width > 0) {
      setFlyTo({
        x: to.left + to.width / 2 - (from.left + from.width / 2),
        y: to.top + to.height / 2 - (from.top + from.height / 2),
        scale: to.width / from.width,
      });
      setPhase("fly");
    } else {
      setPhase("glitch");
    }
  }, [ready, minShown, phase, targetSelector]);

  // 바탕이 다 지워지면 끝
  useEffect(() => {
    if (phase !== "glitch") return undefined;
    onLeave?.();
    const total = GLITCH_S * 1000 + 80;
    const id = window.setTimeout(() => onDone?.(), total);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const glitching = phase === "glitch";

  // 본문(.main-page)은 쌓임 맥락이 따로라, 네비바 위에 덮으려면 body 에 바로 붙인다
  return createPortal(
    <div className="splash" role="status" aria-label="불러오는 중">
      <div className="splash-strips" aria-hidden="true">
        {order.map((rank, i) => (
          <motion.span
            key={i}
            className="splash-strip"
            style={{ top: `${(i * 100) / STRIPS}%`, height: `calc(${100 / STRIPS}% + 1px)` }}
            initial={false}
            animate={
              glitching
                ? {
                    x: [0, 0, jitter[i], jitter[i] * -0.4],
                    opacity: [1, 0.5, 0.55, 0],
                    backgroundColor: redFlash[i] ? [INK, INK, RED, INK] : [INK, INK, INK, INK],
                  }
                : { x: 0, opacity: 1 }
            }
            transition={
              glitching
                ? { duration: STRIP_S, delay: rank * STRIP_GAP_S, times: [0, 0.3, 0.72, 1], ease: "linear" }
                : { duration: 0 }
            }
          />
        ))}
        {/* 얇은 빨간 줄: 지워지는 동안 여기저기 번쩍 */}
        {glitching
          ? slices.map((sl, k) => (
              <motion.span
                key={k}
                className="splash-slice"
                style={{ top: `${sl.top}%`, height: sl.height, left: `${sl.left}%`, width: `${sl.width}%` }}
                initial={{ opacity: 0, x: 0 }}
                animate={{ opacity: [0, 0.65, 0, 0.45, 0], x: [0, sl.shift, -sl.shift * 0.5, sl.shift * 0.3, 0] }}
                transition={{ duration: 0.18, delay: sl.delay, ease: "linear" }}
              />
            ))
          : null}
      </div>
      <div className="splash-inner">
        <motion.div
          ref={logoRef}
          className="splash-logoWrap"
          initial={{ opacity: 0 }}
          animate={
            flyTo
              ? {
                  opacity: 1,
                  x: glitching ? [flyTo.x, flyTo.x - 5, flyTo.x + 3, flyTo.x] : flyTo.x,
                  y: flyTo.y,
                  scale: flyTo.scale,
                }
              : { opacity: 1 }
          }
          transition={
            glitching
              ? { duration: 0.16, ease: "linear" }
              : flyTo
                ? { duration: FLY_S, ease: [0.65, 0, 0.35, 1] }
                : { duration: 0.4, ease: "easeOut" }
          }
          onAnimationComplete={() => {
            if (phase === "fly") setPhase("glitch");
          }}
        >
          <img className="splash-logo" src="/logos/longLogo_white.png" alt="" />
          {/* 빨간 잔상: 붙는 순간 좌우로 어긋났다 돌아온다 */}
          <motion.span
            className="splash-logoGhost"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={
              glitching
                ? { opacity: [0, 0.85, 0.2, 0.7, 0], x: [0, -7, 5, -3, 0] }
                : { opacity: 0, x: 0 }
            }
            transition={{ duration: 0.34, ease: "linear" }}
          />
        </motion.div>
      </div>
    </div>,
    document.body,
  );
};

export default Splash;
