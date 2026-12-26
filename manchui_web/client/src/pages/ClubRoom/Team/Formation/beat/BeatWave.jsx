import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { drawWave, sectionOf } from "./drawWave";
import { loadPeaks } from "./beatDetect";
import { gridCount, gridIndexAt, gridSectionAt, gridTime } from "../model/formationModel";
import { t } from "../model/i18n";

const HEIGHT = 112;
/** 끌기 판정 (px): 이보다 덜 움직이면 누른 자리로 재생 위치 이동 */
const DRAG_SLOP = 4;
/** 이만큼 가까이(px) 누르면 구간 경계 · 1박 선을 잡은 것으로 본다 */
const GRAB_BOUND_PX = 12;
const GRAB_ONE_PX = 14;

/** 보이는 범위: 8박이 넉넉히 들어가게 (3~8초), 재생 위치가 왼쪽 1/3 */
function viewOf(t, grid) {
  const len = grid ? grid[gridSectionAt(t, grid)].len : null;
  const span = len ? Math.min(8000, Math.max(3000, len * 10)) : 6000;
  return { start: Math.max(0, t - span / 3), span };
}

/**
 * 박 위치 맞추기: 음원 파형 위에 박 눈금을 겹쳐 보여 준다 (beat/drawWave.js).
 * - 빨간 1박 선(위쪽 손잡이)을 잡고 끌기: 그 구간 박만 옮긴다 (놓을 때 onShift(구간, ms))
 * - 보라 구간 경계선(아래 시각 표시)을 잡고 끌기: 구간 시작을 옮긴다 (놓을 때 onMoveBoundary(구간, ms))
 * - 그 밖을 끌기: 파형을 밀어 재생 위치 이동 · 짧게 누르기: 그 자리로 이동
 *
 * time: 재생 위치 시계. 재생 중에는 화면을 다시 그리지 않고 그림판만 고친다
 * grid: tempoGrid() 결과 (템포 구간 포함, 없으면 null) · getSource: 파형을 그릴 음원 (useChoreoAudio)
 */
const BeatWave = ({ assetId, getSource, grid, time, onSeek, onShift, onMoveBoundary }) => {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const dragRef = useRef(null);
  const [wave, setWave] = useState({ status: "loading", peaks: null });
  const [width, setWidth] = useState(0);
  // 1박 선 끌기 중: { sec, delta(ms) } — 그 구간 박만 delta 만큼 밀어 그린다
  const [shift, setShift] = useState(null);
  // 구간 경계 끌기 중: { sec, at(ms) }
  const [bound, setBound] = useState(null);

  useEffect(() => {
    if (!assetId) return undefined;
    let alive = true;
    setWave({ status: "loading", peaks: null });
    loadPeaks(assetId, getSource)
      .then((result) => alive && setWave({ status: "ready", peaks: result.peaks }))
      .catch(() => alive && setWave({ status: "error", peaks: null }));
    return () => {
      alive = false;
    };
  }, [assetId, getSource]);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { peaks } = wave;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width) return undefined;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(width * dpr);
    const h = Math.round(HEIGHT * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(canvas);
    const ink = css.color;
    const accent = css.getPropertyValue("--wave-accent").trim() || "#ff655c";
    const draw = () => {
      const t = time.get();
      drawWave(g, { width, height: HEIGHT, t, view: viewOf(t, grid), peaks, grid, shift, bound, ink, accent });
    };
    draw();
    return time.subscribe(draw);
  }, [width, peaks, grid, time, shift, bound]);

  /** 화면 x 근처의 구간 경계 → 구간 번호(1~) (없으면 null) */
  const boundaryAt = (clientX, rect) => {
    if (!grid || !onMoveBoundary) return null;
    const view = viewOf(time.get(), grid);
    const x = clientX - rect.left;
    for (let i = 1; i < grid.length; i += 1) {
      const bx = ((grid[i].at - view.start) / view.span) * rect.width;
      if (Math.abs(bx - x) <= GRAB_BOUND_PX) return i;
    }
    return null;
  };

  /** 화면 x 근처의 1박 선 → 그 박의 구간 번호 (없으면 null) */
  const oneLineAt = (clientX, rect) => {
    if (!grid || !onShift) return null;
    const view = viewOf(time.get(), grid);
    const x = clientX - rect.left;
    const first = gridIndexAt(view.start, grid);
    const last = gridIndexAt(view.start + view.span, grid) + 1;
    for (let i = first; i <= last; i += 1) {
      if (gridCount(i, grid).beat !== 1) continue;
      const bx = ((gridTime(i, grid) - view.start) / view.span) * rect.width;
      if (Math.abs(bx - x) <= GRAB_ONE_PX) return sectionOf(i, grid);
    }
    return null;
  };

  const onPointerDown = (e) => {
    if (e.button != null && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    // 아래쪽 절반은 구간 경계, 위쪽 절반은 1박 선을 먼저 잡는다
    const lower = e.clientY - rect.top > rect.height / 2;
    const near = lower ? boundaryAt(e.clientX, rect) : null;
    const sec = near == null ? oneLineAt(e.clientX, rect) : null;
    const boundSec = near == null && sec == null ? boundaryAt(e.clientX, rect) : near;
    const t = time.get();
    // 끄는 동안은 잡은 때의 배율로 잰다
    dragRef.current = { x: e.clientX, time: t, span: viewOf(t, grid).span, moved: false, sec, bound: boundSec };
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) {
      // 잡을 수 있는 선 위에서는 커서를 바꾼다
      const rect = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.cursor =
        oneLineAt(e.clientX, rect) != null || boundaryAt(e.clientX, rect) != null ? "ew-resize" : "";
      return;
    }
    if (!width) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < DRAG_SLOP) return;
    d.moved = true;
    const ms = (dx / width) * d.span;
    if (d.bound != null) setBound({ sec: d.bound, at: Math.max(0, grid[d.bound].at + ms) });
    else if (d.sec != null) setShift({ sec: d.sec, delta: ms });
    // 파형을 왼쪽으로 밀면 앞으로 (타임라인과 같은 방향)
    else onSeek(Math.max(0, d.time - ms));
  };
  const onPointerUp = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    const ms = ((e.clientX - d.x) / (width || 1)) * d.span;
    if (d.moved && d.bound != null) {
      setBound(null);
      onMoveBoundary(d.bound, Math.max(0, Math.round(grid[d.bound].at + ms)));
      return;
    }
    if (d.moved && d.sec != null) {
      const delta = Math.round(ms);
      setShift(null);
      if (delta) onShift(d.sec, delta);
      return;
    }
    if (d.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const view = viewOf(time.get(), grid);
    onSeek(Math.max(0, view.start + ((e.clientX - rect.left) / rect.width) * view.span));
  };

  return (
    <div className="fmWave" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="fmWave__canvas"
        style={{ height: HEIGHT }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          dragRef.current = null;
          setShift(null);
          setBound(null);
        }}
        role="img"
        aria-label={t("음원 파형과 박 눈금 (빨간 선 1박)")}
      />
      {wave.status !== "ready" ? (
        <p className="fmWave__status">
          {!assetId ? t("아직 음원이 없어요") : wave.status === "loading" ? t("파형을 불러오는 중…") : t("파형을 불러오지 못했어요")}
        </p>
      ) : null}
    </div>
  );
};

export default BeatWave;
