import { PEAKS_PER_SEC } from "./beatDetect";
import { gridCount, gridIndexAt, gridTime } from "../model/formationModel";
import { formatFineClock } from "./clock";
import { t } from "../model/i18n";

const TEMPO_COLOR = "#a78bfa";
const FONT = "Pretendard, system-ui, sans-serif";
/** 파형 막대 하나의 폭 (px) */
const BAR_PX = 2;

/** 박 번호가 속한 구간 번호 */
export function sectionOf(index, grid) {
  let i = 0;
  while (i + 1 < grid.length && grid[i + 1].base <= index) i += 1;
  return i;
}

function drawLine(g, x, top, height, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, top);
  g.lineTo(x, height);
  g.stroke();
}

function drawPeaks(g, { width, height, view, peaks, ink }) {
  const mid = height / 2 + 8;
  g.fillStyle = ink;
  g.globalAlpha = 0.28;
  for (let x = 0; x < width; x += BAR_PX) {
    const i = Math.floor(((view.start + (x / width) * view.span) / 1000) * PEAKS_PER_SEC);
    const v = i >= 0 && i < peaks.length ? peaks[i] : 0;
    const h = Math.max(1, v * (height / 2 - 14));
    g.fillRect(x, mid - h, BAR_PX - 0.5, h * 2);
  }
  g.globalAlpha = 1;
}

/** 템포 구간: 짝수 구간은 옅게 칠하고, 바뀌는 곳은 보라 실선 + "구간 n · 시각" */
function drawSections(g, { width, height, grid, bound }, xOf) {
  grid.forEach((s, i) => {
    if (i % 2 === 1) {
      const x0 = Math.max(0, xOf(s.at));
      const x1 = Math.min(width, xOf(grid[i + 1]?.at ?? Infinity));
      if (x1 > x0) {
        g.fillStyle = TEMPO_COLOR;
        g.globalAlpha = 0.1;
        g.fillRect(x0, 0, x1 - x0, height);
        g.globalAlpha = 1;
      }
    }
    if (i === 0) return;
    const at = bound?.sec === i ? bound.at : s.at;
    const x = Math.round(xOf(at)) + 0.5;
    if (x < -120 || x > width) return;
    drawLine(g, x, 0, height, TEMPO_COLOR, 2);
    const label = t("구간 {n} · {time}", { n: i + 1, time: formatFineClock(at) });
    g.font = `700 10px ${FONT}`;
    const w = g.measureText(label).width + 8;
    const left = Math.min(x, width - w);
    g.fillStyle = TEMPO_COLOR;
    g.fillRect(left, height - 16, w, 16);
    g.fillStyle = "#fff";
    g.textAlign = "left";
    g.fillText(label, left + 4, height - 4.5);
  });
}

/** 1박: 위쪽에 잡을 수 있는 손잡이 ("몇 번째 8카운트 · 1") */
function drawFirstBeat(g, x, eight, height, accent) {
  const label = eight >= 1 ? `${eight}·1` : "1";
  g.font = `700 10px ${FONT}`;
  const w = Math.max(22, g.measureText(label).width + 10);
  g.fillStyle = accent;
  g.beginPath();
  if (g.roundRect) g.roundRect(x - w / 2, 1, w, 16, 8);
  else g.rect(x - w / 2, 1, w, 16);
  g.fill();
  drawLine(g, x, 17, height, accent, 2);
  g.fillStyle = "#fff";
  g.fillText(label, x, 12.5);
}

function drawBeats(g, { width, height, view, grid, shift, ink, accent }, xOf) {
  const first = gridIndexAt(view.start - view.span, grid);
  const last = gridIndexAt(view.start + 2 * view.span, grid) + 1;
  g.textAlign = "center";
  for (let i = first; i <= last; i += 1) {
    const t = gridTime(i, grid) + (shift && sectionOf(i, grid) === shift.sec ? shift.delta : 0);
    if (t < 0) continue;
    const x = Math.round(xOf(t)) + 0.5;
    if (x < -40 || x > width + 40) continue;
    const { beat, eight } = gridCount(i, grid);
    if (beat === 1) {
      drawFirstBeat(g, x, eight, height, accent);
      continue;
    }
    g.globalAlpha = 0.35;
    drawLine(g, x, 18, height, ink, 1);
    g.globalAlpha = 0.6;
    g.font = `600 11px ${FONT}`;
    g.fillStyle = ink;
    g.fillText(String(beat), x, 12);
    g.globalAlpha = 1;
  }
}

/**
 * 음원 파형 위에 박 눈금 · 템포 구간 · 재생 위치를 그린다.
 * t: 재생 위치 · view: 보이는 범위 { start, span } (ms) · peaks: 파형 (없으면 눈금만) · grid: 박 계산표 (없으면 null)
 * shift: 끌고 있는 1박 { sec, delta } · bound: 끌고 있는 구간 경계 { sec, at }
 */
export function drawWave(g, scene) {
  const { width, height, t, view, peaks, grid, ink } = scene;
  const xOf = (ms) => ((ms - view.start) / view.span) * width;
  g.clearRect(0, 0, width, height);
  if (peaks) drawPeaks(g, scene);
  if (grid) {
    drawSections(g, scene, xOf);
    drawBeats(g, scene, xOf);
  }
  drawLine(g, Math.round(xOf(t)) + 0.5, 18, height, ink, 1.5);
}
