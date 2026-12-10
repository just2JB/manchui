/**
 * 대형 내보내기 · 가져오기
 *  - 데이터 파일(JSON): 다른 팀에서 가져다 쓸 수 있게. 댄서 이름은 "댄서 1" 식으로 지운다
 *  - 정리표 이미지(PNG): 전체 대형을 한 장에
 */
import {
  DANCER_RADIUS,
  formationLabel,
  pickDoc,
  stageOutline,
  stageShape,
} from "./formationModel.js";

const FILE_TYPE = "manchui-formation";
const FILE_VERSION = 1;

/** 파일 이름에 못 쓰는 글자 빼기 */
export function safeFileName(title, fallback = "대형") {
  const name = String(title ?? "")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return name || fallback;
}

/** 다른 팀에 넘길 데이터: 음원 · 팀원 연결은 빼고, 댄서 이름은 번호로 */
export function buildShareFile(doc) {
  return {
    type: FILE_TYPE,
    version: FILE_VERSION,
    title: doc.title,
    stage: doc.stage,
    bpm: doc.bpm ?? null,
    beatOffsetMs: doc.beatOffsetMs ?? 0,
    tempoChanges: doc.tempoChanges ?? [],
    dancers: doc.dancers.map((d, i) => ({
      id: d.id,
      name: `댄서 ${i + 1}`,
      color: d.color,
    })),
    formations: doc.formations,
  };
}

/** 가져온 파일 → 새 안무로 만들 문서. 형식이 아니면 Error */
export function parseShareFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("대형 파일이 아니에요.");
  }
  if (
    !data ||
    data.type !== FILE_TYPE ||
    !Array.isArray(data.formations) ||
    !Array.isArray(data.dancers)
  ) {
    throw new Error("대형 파일이 아니에요.");
  }
  if (Number(data.version) > FILE_VERSION)
    throw new Error(
      "더 새 버전에서 만든 파일이에요. 새로고침 후 다시 해 주세요.",
    );
  const doc = pickDoc({ ...data, audioAssetId: null });
  return {
    ...doc,
    title: String(data.title || "가져온 대형"),
    dancers: doc.dancers.map((d, i) => ({
      id: String(d.id),
      name: String(d.name || `댄서 ${i + 1}`),
      color: d.color,
      memberId: null,
    })),
  };
}

/** 파일 내려받기 (폰이면 공유 창) */
export async function saveBlob(blob, fileName) {
  const file =
    typeof File !== "undefined"
      ? new File([blob], fileName, { type: blob.type })
      : null;
  const coarse =
    typeof window !== "undefined" &&
    window.matchMedia?.("(pointer: coarse)").matches;
  if (coarse && file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
      // 공유가 안 되면 내려받기로
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ───────── 정리표 이미지 ───────── */

const FONT = `-apple-system, BlinkMacSystemFont, "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
const CELL_W = 340;
const GAP = 20;
const MARGIN = 28;
const STAGE_PAD = 14;
const NOTE_LINE = 18;
const NOTE_MAX_LINES = 6;

/** 글을 폭에 맞게 줄로 나눈다 (글자 단위) */
function wrapLines(ctx, text, width, maxLines) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > width && line) {
        out.push(line);
        line = ch.trimStart();
      } else {
        line += ch;
      }
    }
    out.push(line);
  }
  if (out.length > maxLines) {
    const cut = out.slice(0, maxLines);
    cut[maxLines - 1] = `${cut[maxLines - 1].slice(0, -1)}…`;
    return cut;
  }
  return out;
}

/** 이름이 길면 줄여서 */
function fitText(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > width)
    s = s.slice(0, -1);
  return `${s}…`;
}

/**
 * 전체 대형 정리표를 그린 canvas.
 * @param {object} doc
 * @param {{ names?: boolean, notes?: boolean }} options names: 이름 보이기(끄면 번호) · notes: 메모 넣기
 */
export function drawFormationSheet(doc, { names = true, notes = true } = {}) {
  const shape = stageShape(doc.stage);
  const b = shape.bounds;
  const spanX = b.x1 - b.x0;
  const spanY = b.y1 - b.y0;
  const stageW = CELL_W - STAGE_PAD * 2;
  const scale = stageW / spanX;
  const stageH = spanY * scale;
  const count = doc.formations.length;
  const cols = Math.min(count, count <= 4 ? 2 : 3);
  const rows = Math.ceil(count / cols);

  const measure = document.createElement("canvas").getContext("2d");
  measure.font = `13px ${FONT}`;
  const noteLines = doc.formations.map((f) =>
    notes && f.note
      ? wrapLines(measure, f.note, CELL_W - 8, NOTE_MAX_LINES)
      : [],
  );
  const HEAD = 30;
  const AUD = 22;
  const cellH = (lines) =>
    HEAD +
    STAGE_PAD * 2 +
    stageH +
    AUD +
    (lines.length ? 6 + lines.length * NOTE_LINE : 0);
  const rowH = [];
  for (let r = 0; r < rows; r += 1) {
    rowH.push(
      Math.max(...noteLines.slice(r * cols, r * cols + cols).map(cellH)),
    );
  }
  const TITLE_H = 48;
  const width = MARGIN * 2 + cols * CELL_W + (cols - 1) * GAP;
  const height =
    MARGIN * 2 + TITLE_H + rowH.reduce((a, h) => a + h, 0) + (rows - 1) * GAP;

  const ratio = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#111";
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(
    fitText(ctx, doc.title || "대형", width - MARGIN * 2),
    MARGIN,
    MARGIN + 14,
  );
  ctx.fillStyle = "#888";
  ctx.font = `13px ${FONT}`;
  ctx.fillText(
    `대형 ${count}개 · 인원 ${doc.dancers.length}명 · 무대 ${doc.stage.width}×${doc.stage.depth}m`,
    MARGIN,
    MARGIN + 38,
  );

  const dancerNo = new Map(doc.dancers.map((d, i) => [d.id, i + 1]));
  const outline = stageOutline(shape);
  let y0 = MARGIN + TITLE_H;
  doc.formations.forEach((formation, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    if (col === 0 && row > 0) y0 += rowH[row - 1] + GAP;
    const x0 = MARGIN + col * (CELL_W + GAP);

    // 제목
    ctx.fillStyle = "#111";
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(
      fitText(ctx, `${i + 1}. ${formationLabel(formation, i)}`, CELL_W),
      x0,
      y0 + 12,
    );

    // 무대
    const sx = x0 + STAGE_PAD;
    const sy = y0 + HEAD + STAGE_PAD;
    const px = (x) => sx + (x - b.x0) * scale;
    const py = (y) => sy + (y - b.y0) * scale;
    ctx.fillStyle = "#f5f5f7";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0 + HEAD, CELL_W, stageH + STAGE_PAD * 2, 10);
    else ctx.rect(x0, y0 + HEAD, CELL_W, stageH + STAGE_PAD * 2);
    ctx.fill();
    if (shape.floor) {
      ctx.strokeStyle = "#d4d4d8";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        px(shape.floor.x0),
        py(shape.floor.y0),
        (shape.floor.x1 - shape.floor.x0) * scale,
        (shape.floor.y1 - shape.floor.y0) * scale,
      );
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    outline.forEach((p, k) =>
      k ? ctx.lineTo(px(p.x), py(p.y)) : ctx.moveTo(px(p.x), py(p.y)),
    );
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 가운데 선
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px(shape.width / 2), py(0));
    ctx.lineTo(px(shape.width / 2), py(shape.depth));
    ctx.stroke();

    // 댄서
    const r = Math.max(7, DANCER_RADIUS * scale);
    for (const dancer of doc.dancers) {
      const p = formation.positions?.[dancer.id];
      if (!p) continue;
      const cx = px(p.x);
      const cy = py(p.y);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = dancer.color || "#ff655c";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = "center";
      if (names) {
        ctx.font = `600 11px ${FONT}`;
        const label = fitText(ctx, dancer.name, 64);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeText(label, cx, cy + r + 8);
        ctx.fillStyle = "#222";
        ctx.fillText(label, cx, cy + r + 8);
      } else {
        ctx.font = `700 ${Math.round(r * 1.05)}px ${FONT}`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(dancerNo.get(dancer.id)), cx, cy + 0.5);
      }
      ctx.textAlign = "left";
    }

    // 관객
    ctx.fillStyle = "#9ca3af";
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "관객",
      x0 + CELL_W / 2,
      y0 + HEAD + stageH + STAGE_PAD * 2 + AUD / 2,
    );
    ctx.textAlign = "left";

    // 메모
    const lines = noteLines[i];
    if (lines.length) {
      ctx.fillStyle = "#333";
      ctx.font = `13px ${FONT}`;
      const top = y0 + HEAD + stageH + STAGE_PAD * 2 + AUD + 6;
      lines.forEach((line, k) =>
        ctx.fillText(line, x0 + 4, top + NOTE_LINE * k + NOTE_LINE / 2),
      );
    }
  });
  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("이미지를 만들지 못했어요.")),
      "image/png",
    );
  });
}
