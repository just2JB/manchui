import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchAudioUrl } from "../../../../api/assetsApi";
import { PEAKS_PER_SEC, loadPeaks } from "./beatDetect";
import { gridCount, gridIndexAt, gridSectionAt, gridTime } from "./formationModel";

const HEIGHT = 112;

/** 경계 시각 표시: 66720 → "1:06.72" */
function clock(ms) {
  const cs = Math.max(0, Math.round(ms / 10));
  const s = Math.floor(cs / 100);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

/** 박 번호가 속한 구간 번호 */
function sectionOf(index, grid) {
  let i = 0;
  while (i + 1 < grid.length && grid[i + 1].base <= index) i += 1;
  return i;
}
/** 끌기 판정 (px): 이보다 덜 움직이면 누른 자리로 재생 위치 이동 */
const DRAG_SLOP = 4;

/**
 * 박 위치 맞추기: 음원 파형 위에 박 눈금을 겹쳐 보여 준다.
 * - 빨간 1박 선(위쪽 손잡이)을 잡고 끌기: 그 구간 박만 옮긴다 (놓을 때 onShift(구간, ms))
 * - 보라 구간 경계선(아래 시각 표시)을 잡고 끌기: 구간 시작을 옮긴다 (놓을 때 onMoveBoundary(구간, ms))
 * - 그 밖을 끌기: 파형을 밀어 재생 위치 이동 · 짧게 누르기: 그 자리로 이동
 * 보이는 범위는 재생 위치를 따라간다 (재생 위치가 왼쪽 1/3).
 * grid: tempoGrid() 결과 (템포 구간 포함, 없으면 null)
 */
const BeatWave = ({ assetId, grid, timeMs, onSeek, onShift, onMoveBoundary }) => {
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
    fetchAudioUrl(assetId)
      .then((url) => loadPeaks(assetId, url))
      .then((result) => alive && setWave({ status: "ready", peaks: result.peaks }))
      .catch(() => alive && setWave({ status: "error", peaks: null }));
    return () => {
      alive = false;
    };
  }, [assetId]);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 보이는 범위: 8박이 넉넉히 들어가게 (3~8초)
  const len = grid ? grid[gridSectionAt(timeMs, grid)].len : null;
  const span = len ? Math.min(8000, Math.max(3000, len * 10)) : 6000;
  const viewStart = Math.max(0, timeMs - span / 3);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = HEIGHT * dpr;
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, HEIGHT);
    const ink = getComputedStyle(canvas).color;
    const accent = getComputedStyle(canvas).getPropertyValue("--wave-accent").trim() || "#ff655c";
    const xOf = (t) => ((t - viewStart) / span) * width;
    const mid = HEIGHT / 2 + 8;

    // 파형
    const peaks = wave.peaks;
    if (peaks) {
      g.fillStyle = ink;
      g.globalAlpha = 0.28;
      const step = 2;
      for (let x = 0; x < width; x += step) {
        const i = Math.floor(((viewStart + (x / width) * span) / 1000) * PEAKS_PER_SEC);
        const v = i >= 0 && i < peaks.length ? peaks[i] : 0;
        const h = Math.max(1, v * (HEIGHT / 2 - 14));
        g.fillRect(x, mid - h, step - 0.5, h * 2);
      }
      g.globalAlpha = 1;
    }

    // 박 눈금
    if (grid) {
      // 템포 구간: 짝수 구간은 옅게 칠하고, 바뀌는 곳은 보라 실선 + "구간 n · bpm"
      const tempo = "#a78bfa";
      grid.forEach((s, i) => {
        const end = grid[i + 1]?.at ?? Infinity;
        if (i % 2 === 1) {
          const x0 = Math.max(0, xOf(s.at));
          const x1 = Math.min(width, xOf(end));
          if (x1 > x0) {
            g.fillStyle = tempo;
            g.globalAlpha = 0.1;
            g.fillRect(x0, 0, x1 - x0, HEIGHT);
            g.globalAlpha = 1;
          }
        }
        if (i === 0) return;
        const at = bound?.sec === i ? bound.at : s.at;
        const x = Math.round(xOf(at)) + 0.5;
        if (x < -120 || x > width) return;
        g.strokeStyle = tempo;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, HEIGHT);
        g.stroke();
        const label = `구간 ${i + 1} · ${clock(at)}`;
        g.font = "700 10px Pretendard, system-ui, sans-serif";
        const w = g.measureText(label).width + 8;
        g.fillStyle = tempo;
        g.fillRect(Math.min(x, width - w), HEIGHT - 16, w, 16);
        g.fillStyle = "#fff";
        g.textAlign = "left";
        g.fillText(label, Math.min(x, width - w) + 4, HEIGHT - 4.5);
      });
      const first = gridIndexAt(viewStart - span, grid);
      const last = gridIndexAt(viewStart + 2 * span, grid) + 1;
      g.font = "600 11px Pretendard, system-ui, sans-serif";
      g.textAlign = "center";
      for (let i = first; i <= last; i += 1) {
        const t = gridTime(i, grid) + (shift && sectionOf(i, grid) === shift.sec ? shift.delta : 0);
        if (t < 0) continue;
        const x = Math.round(xOf(t)) + 0.5;
        if (x < -40 || x > width + 40) continue;
        const { beat, eight } = gridCount(i, grid);
        const one = beat === 1;
        if (one) {
          // 잡을 수 있는 손잡이
          const label = eight >= 1 ? `${eight}·1` : "1";
          g.font = "700 10px Pretendard, system-ui, sans-serif";
          const w = Math.max(22, g.measureText(label).width + 10);
          g.fillStyle = accent;
          g.globalAlpha = 1;
          g.beginPath();
          g.roundRect?.(x - w / 2, 1, w, 16, 8);
          if (!g.roundRect) g.rect(x - w / 2, 1, w, 16);
          g.fill();
          g.strokeStyle = accent;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x, 17);
          g.lineTo(x, HEIGHT);
          g.stroke();
          g.fillStyle = "#fff";
          g.textAlign = "center";
          g.fillText(label, x, 12.5);
          g.font = "600 11px Pretendard, system-ui, sans-serif";
          continue;
        }
        g.strokeStyle = one ? accent : ink;
        g.globalAlpha = one ? 1 : 0.35;
        g.lineWidth = one ? 2 : 1;
        g.beginPath();
        g.moveTo(x, 18);
        g.lineTo(x, HEIGHT);
        g.stroke();
        g.globalAlpha = one ? 1 : 0.6;
        g.fillStyle = one ? accent : ink;
        g.fillText(one && eight >= 1 ? `${eight}·1` : String(beat), x, 12);
      }
      g.globalAlpha = 1;
    }

    // 재생 위치
    const px = Math.round(xOf(timeMs)) + 0.5;
    g.strokeStyle = ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(px, 18);
    g.lineTo(px, HEIGHT);
    g.stroke();
  }, [width, wave.peaks, grid, timeMs, viewStart, span, shift, bound]);

  /** 화면 x 근처의 구간 경계 → 구간 번호(1~) (없으면 null) */
  const boundaryAt = (clientX, rect) => {
    if (!grid || !onMoveBoundary) return null;
    const x = clientX - rect.left;
    for (let i = 1; i < grid.length; i += 1) {
      const bx = ((grid[i].at - viewStart) / span) * rect.width;
      if (Math.abs(bx - x) <= 12) return i;
    }
    return null;
  };

  /** 화면 x 근처의 1박 선 → 그 박의 구간 번호 (없으면 null) */
  const oneLineAt = (clientX, rect) => {
    if (!grid || !onShift) return null;
    const x = clientX - rect.left;
    const first = gridIndexAt(viewStart, grid);
    const last = gridIndexAt(viewStart + span, grid) + 1;
    for (let i = first; i <= last; i += 1) {
      if (gridCount(i, grid).beat !== 1) continue;
      const bx = ((gridTime(i, grid) - viewStart) / span) * rect.width;
      if (Math.abs(bx - x) <= 14) return sectionOf(i, grid);
    }
    return null;
  };

  const onPointerDown = (e) => {
    if (e.button != null && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    // 아래쪽 절반은 구간 경계, 위쪽 절반은 1박 선을 먼저 잡는다
    const lower = e.clientY - rect.top > rect.height / 2;
    const b = lower ? boundaryAt(e.clientX, rect) : null;
    const sec = b == null ? oneLineAt(e.clientX, rect) : null;
    const b2 = b == null && sec == null ? boundaryAt(e.clientX, rect) : b;
    dragRef.current = { x: e.clientX, time: timeMs, moved: false, sec, bound: b2 };
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) {
      // 1박 선 위에서는 잡을 수 있다는 커서
      const rect = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.cursor =
        oneLineAt(e.clientX, rect) != null || boundaryAt(e.clientX, rect) != null ? "ew-resize" : "";
      return;
    }
    if (!width) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < DRAG_SLOP) return;
    d.moved = true;
    if (d.bound != null) {
      setBound({ sec: d.bound, at: Math.max(0, grid[d.bound].at + (dx / width) * span) });
      return;
    }
    if (d.sec != null) {
      setShift({ sec: d.sec, delta: (dx / width) * span });
      return;
    }
    // 파형을 왼쪽으로 밀면 앞으로 (타임라인과 같은 방향)
    onSeek(Math.max(0, d.time - (dx / width) * span));
  };
  const onPointerUp = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (d?.bound != null && d.moved) {
      const at = Math.max(0, Math.round(grid[d.bound].at + ((e.clientX - d.x) / (width || 1)) * span));
      setBound(null);
      onMoveBoundary(d.bound, at);
      return;
    }
    if (d?.sec != null && d.moved) {
      const delta = Math.round(((e.clientX - d.x) / (width || 1)) * span);
      setShift(null);
      if (delta) onShift(d.sec, delta);
      return;
    }
    if (!d || d.moved) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, viewStart + ((e.clientX - rect.left) / rect.width) * span));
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
        aria-label="음원 파형과 박 눈금. 빨간 1박 선을 끌어 박 위치를 옮겨요"
      />
      {wave.status !== "ready" ? (
        <p className="fmWave__status">
          {!assetId ? "음원을 먼저 연결해 주세요" : wave.status === "loading" ? "파형을 불러오는 중…" : "파형을 불러오지 못했어요"}
        </p>
      ) : null}
    </div>
  );
};

export default BeatWave;
