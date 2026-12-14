import { useEffect, useRef } from "react";
import "./DotField.css";

/**
 * 바탕 점 무늬 위에 얹는 캔버스: 마우스 가까운 점이 천천히 빨갛게 밝아지고, 멀어지면 더 천천히 돌아온다.
 * 점 자리는 CSS 점 무늬(radial-gradient … 0 0 / gap gap)와 같다: 각 칸 가운데.
 * 부모는 position 이 있고 isolation: isolate 여야 한다 (캔버스는 부모 바탕 위 · 내용 아래).
 * 마우스가 있는 PC에서만, 움직임 줄이기 설정이면 그리지 않는다. 점들이 다 자리를 잡으면 그리기를 멈춘다.
 */
export default function DotField({
  gap = 22,
  radius = 130,
  color = "255, 59, 59",
  /** 밝아지는 빠르기 · 돌아오는 빠르기 (초, 클수록 느림) */
  rise = 0.18,
  fall = 0.6,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!host) return undefined;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || calm.matches) return undefined;

    const ctx = canvas.getContext("2d");
    let cols = 0;
    let rows = 0;
    let level = new Float32Array(0);
    const active = new Set();
    let pointer = null; // 부모 기준 좌표
    let frame = 0;
    let last = 0;
    let moved = false;

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / gap);
      rows = Math.ceil(h / gap);
      level = new Float32Array(cols * rows);
      active.clear();
      wake();
    };

    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      let changing = moved;
      moved = false;
      // 마우스 둘레 점: 가까울수록 목표 밝기가 높다
      if (pointer) {
        const c0 = Math.max(0, Math.floor((pointer.x - radius) / gap));
        const c1 = Math.min(cols - 1, Math.floor((pointer.x + radius) / gap));
        const r0 = Math.max(0, Math.floor((pointer.y - radius) / gap));
        const r1 = Math.min(rows - 1, Math.floor((pointer.y + radius) / gap));
        for (let r = r0; r <= r1; r += 1) {
          for (let c = c0; c <= c1; c += 1) {
            const d = Math.hypot(c * gap + gap / 2 - pointer.x, r * gap + gap / 2 - pointer.y);
            if (d < radius) active.add(r * cols + c);
          }
        }
      }
      const kRise = 1 - Math.exp(-dt / rise);
      const kFall = 1 - Math.exp(-dt / fall);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const i of active) {
        const x = (i % cols) * gap + gap / 2;
        const y = Math.floor(i / cols) * gap + gap / 2;
        let target = 0;
        if (pointer) {
          const t = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / radius);
          target = t * t * (3 - 2 * t);
        }
        const v = level[i] + (target - level[i]) * (target > level[i] ? kRise : kFall);
        level[i] = v;
        if (Math.abs(target - v) > 0.004) changing = true;
        if (v < 0.01 && target === 0) {
          level[i] = 0;
          active.delete(i);
          continue;
        }
        ctx.beginPath();
        ctx.arc(x, y, 1 + v * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, ${(v * 0.95).toFixed(3)})`;
        ctx.fill();
      }
      frame = changing ? requestAnimationFrame(step) : 0;
    };

    function wake() {
      moved = true;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    }

    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      const rect = host.getBoundingClientRect();
      pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      wake();
    };
    // 창 밖으로 나가면 점들이 천천히 돌아온다
    const onLeave = () => {
      pointer = null;
      wake();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [gap, radius, color, rise, fall]);

  return <canvas ref={canvasRef} className="dotField" aria-hidden="true" />;
}
