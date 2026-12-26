/**
 * 대형 내보내기 · 가져오기
 *  - 데이터 파일(JSON): 다른 팀에서 가져다 쓸 수 있게. 댄서 이름은 "댄서 1" 식으로 지운다
 *  - 정리표 이미지(PNG): 전체 대형을 한 장에
 */
import {
  DANCER_RADIUS,
  formationLabel,
  markObject,
  pickDoc,
  stageOutline,
  stageShape,
} from "./formationModel.js";
import { t } from "./i18n.js";

const FILE_TYPE = "manchui-formation";
const FILE_VERSION = 1;

/** 파일 이름에 못 쓰는 글자 빼기 */
export function safeFileName(title, fallback = t("대형")) {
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
      name: t("댄서 {n}", { n: i + 1 }),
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
    throw new Error(t("대형 파일이 아니에요."));
  }
  if (
    !data ||
    data.type !== FILE_TYPE ||
    !Array.isArray(data.formations) ||
    !Array.isArray(data.dancers)
  ) {
    throw new Error(t("대형 파일이 아니에요."));
  }
  if (Number(data.version) > FILE_VERSION)
    throw new Error(
      t("더 새 버전에서 만든 파일이에요. 새로고침 후 다시 해 주세요."),
    );
  const doc = pickDoc({ ...data, audioAssetId: null });
  return {
    ...doc,
    title: String(data.title || t("가져온 대형")),
    dancers: doc.dancers.map((d, i) => ({
      id: String(d.id),
      name: String(d.name || t("댄서 {n}", { n: i + 1 })),
      color: d.color,
      memberId: null,
    })),
  };
}

/** 파일 내려받기 (폰이면 공유 창) */
export async function saveBlob(blob, fileName, { download = false } = {}) {
  const file =
    typeof File !== "undefined"
      ? new File([blob], fileName, { type: blob.type })
      : null;
  const coarse =
    typeof window !== "undefined" &&
    window.matchMedia?.("(pointer: coarse)").matches;
  if (!download && coarse && file && navigator.canShare?.({ files: [file] })) {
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

/** 한 장에 넣는 대형 수 (많으면 여러 장으로 나눈다) */
export const SHEET_PAGE_SIZE = 12;
/** 무대 그림 최대 높이 (세로로 긴 무대) */
const STAGE_MAX_H = 300;

const THEMES = {
  dark: {
    bg: "#0f0f10",
    text: "#f4f4f5",
    sub: "#a1a1aa",
    panel: "#1c1c1f",
    stage: "#26262a",
    line: "#71717a",
    center: "#3f3f46",
    floor: "#52525b",
    halo: "#0f0f10",
    name: "#f4f4f5",
    note: "#d4d4d8",
  },
  light: {
    bg: "#ffffff",
    text: "#111111",
    sub: "#888888",
    panel: "#f5f5f7",
    stage: "#ffffff",
    line: "#9ca3af",
    center: "#e5e7eb",
    floor: "#d4d4d8",
    halo: "#ffffff",
    name: "#222222",
    note: "#333333",
  },
};

/** 마킹 하나 (stage/MarkGlyph.jsx 와 같은 모양, 무대 단위 → 픽셀) */
function drawMark(ctx, mark, cx, cy, scale, flipped, dark) {
  const S = 0.17 * scale;
  // 밝은 바탕에선 흰 테이프가 안 보여서 회색으로
  const color = !dark && mark.color === "#f5f5f5" ? "#9ca3af" : mark.color;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((((mark.rot || 0) + (flipped ? 180 : 0)) * Math.PI) / 180);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, 0.045 * scale);
  ctx.lineCap = "square";
  const line = (x1, y1, x2, y2) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const obj = markObject(mark);
  if (obj) {
    // 사물: 위에서 본 모양 (반투명 바탕 + 테두리, 계단은 칸 줄)
    const w = obj.w * scale;
    const d = obj.d * scale;
    ctx.lineWidth = Math.max(1.2, 0.04 * scale);
    ctx.beginPath();
    if (obj.round) ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    else ctx.rect(-w / 2, -d / 2, w, d);
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    for (let i = 1; i < (obj.steps || 0); i += 1) line(-w / 2, -d / 2 + (d * i) / obj.steps, w / 2, -d / 2 + (d * i) / obj.steps);
  } else if (mark.shape === "dot") {
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, 0.07 * scale), 0, Math.PI * 2);
    ctx.fill();
  } else if (mark.shape === "x") {
    line(-S, -S, S, S);
    line(-S, S, S, -S);
  } else if (mark.shape === "plus") {
    line(-S, 0, S, 0);
    line(0, -S, 0, S);
  } else if (mark.shape === "line") {
    line(-S * 1.4, 0, S * 1.4, 0);
  } else {
    line(-S, -S, S, -S);
    line(0, -S, 0, S);
  }
  ctx.restore();
}

/**
 * 대형 정리표 한 장을 그린 canvas.
 * @param {object} doc
 * @param {{ names?: boolean, notes?: boolean, dark?: boolean, from?: number, to?: number, page?: number, pages?: number }} options
 *   names: 이름 보이기(끄면 번호) · notes: 대형 메모 넣기 · dark: 어두운 바탕 · flipped: 관객을 위로(무대 180° 돌림)
 *   from~to: 이 장에 넣을 대형 (번호는 전체 기준)
 */
export function drawFormationSheet(
  doc,
  { names = true, notes = true, marks = true, dark = true, flipped = false, from = 0, to = doc.formations.length, page = 1, pages = 1 } = {},
) {
  const c = dark ? THEMES.dark : THEMES.light;
  const shape = stageShape(doc.stage);
  const b = shape.bounds;
  const spanX = b.x1 - b.x0;
  const spanY = b.y1 - b.y0;
  const scale = Math.min((CELL_W - STAGE_PAD * 2) / spanX, STAGE_MAX_H / spanY);
  const stageW = spanX * scale;
  const stageH = spanY * scale;
  const list = doc.formations.slice(from, to);
  const total = doc.formations.length;
  const count = list.length;
  // 칸 수는 전체 대형 수로 정한다 (장마다 폭이 같게)
  const cols = Math.min(count, total <= 4 ? 2 : 3);
  const rows = Math.ceil(count / cols);

  const measure = document.createElement("canvas").getContext("2d");
  measure.font = `13px ${FONT}`;
  // 메모: 한 줄에 하나씩 "· 내용"
  const noteLines = list.map((f) => {
    const text = notes ? String(f.note ?? "").trim() : "";
    return text ? wrapLines(measure, text, CELL_W - 8, NOTE_MAX_LINES) : [];
  });
  const HEAD = 30;
  const AUD = 22;
  const cellH = (lines) => HEAD + STAGE_PAD * 2 + stageH + AUD + (lines.length ? 6 + lines.length * NOTE_LINE : 0);
  const rowH = [];
  for (let r = 0; r < rows; r += 1) {
    rowH.push(Math.max(...noteLines.slice(r * cols, r * cols + cols).map(cellH)));
  }
  const TITLE_H = 48;
  const width = MARGIN * 2 + cols * CELL_W + (cols - 1) * GAP;
  const height = MARGIN * 2 + TITLE_H + rowH.reduce((a, h) => a + h, 0) + (rows - 1) * GAP;

  const ratio = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "middle";

  ctx.fillStyle = c.text;
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(fitText(ctx, doc.title || t("대형"), width - MARGIN * 2), MARGIN, MARGIN + 14);
  ctx.fillStyle = c.sub;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(
    [
      t("대형 {n}개", { n: total }),
      t("인원 {n}명", { n: doc.dancers.length }),
      t("무대 {width}×{depth}칸", { width: doc.stage.width, depth: doc.stage.depth }),
      pages > 1 && t("{at}/{all}장", { at: page, all: pages }),
    ]
      .filter(Boolean)
      .join(" · "),
    MARGIN,
    MARGIN + 38,
  );

  const dancerNo = new Map(doc.dancers.map((d, i) => [d.id, i + 1]));
  const outline = stageOutline(shape);
  let y0 = MARGIN + TITLE_H;
  list.forEach((formation, j) => {
    const i = from + j;
    const col = j % cols;
    const row = Math.floor(j / cols);
    if (col === 0 && row > 0) y0 += rowH[row - 1] + GAP;
    const x0 = MARGIN + col * (CELL_W + GAP);

    // 제목
    ctx.fillStyle = c.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(fitText(ctx, `${i + 1}. ${formationLabel(formation, i)}`, CELL_W), x0, y0 + 12);

    // 무대 (칸 가운데). 관객이 위면 관객 글자 아래에 무대를 두고 180° 돌려 그린다
    const panelY = y0 + HEAD + (flipped ? AUD : 0);
    const sx = x0 + (CELL_W - stageW) / 2;
    const sy = panelY + STAGE_PAD;
    const px = (x) => sx + (flipped ? b.x1 - x : x - b.x0) * scale;
    const py = (y) => sy + (flipped ? b.y1 - y : y - b.y0) * scale;
    ctx.fillStyle = c.panel;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, panelY, CELL_W, stageH + STAGE_PAD * 2, 10);
    else ctx.rect(x0, panelY, CELL_W, stageH + STAGE_PAD * 2);
    ctx.fill();
    if (shape.floor) {
      ctx.strokeStyle = c.floor;
      ctx.setLineDash([4, 4]);
      const fx = [px(shape.floor.x0), px(shape.floor.x1)];
      const fy = [py(shape.floor.y0), py(shape.floor.y1)];
      ctx.strokeRect(Math.min(...fx), Math.min(...fy), Math.abs(fx[1] - fx[0]), Math.abs(fy[1] - fy[0]));
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    outline.forEach((p, k) => (k ? ctx.lineTo(px(p.x), py(p.y)) : ctx.moveTo(px(p.x), py(p.y))));
    ctx.closePath();
    ctx.fillStyle = c.stage;
    ctx.fill();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 가운데 선
    ctx.strokeStyle = c.center;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px(shape.width / 2), py(0));
    ctx.lineTo(px(shape.width / 2), py(shape.depth));
    ctx.stroke();

    // 마킹 (바닥 테이프, 무대 그림과 같은 모양)
    if (marks) {
      for (const m of doc.stage.marks ?? []) {
        drawMark(ctx, m, px(m.x), py(m.y), scale, flipped, dark);
      }
    }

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
      ctx.strokeStyle = "rgba(0,0,0,0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = "center";
      if (names) {
        ctx.font = `600 11px ${FONT}`;
        const label = fitText(ctx, dancer.name, 64);
        ctx.lineWidth = 3;
        ctx.strokeStyle = c.halo;
        ctx.strokeText(label, cx, cy + r + 8);
        ctx.fillStyle = c.name;
        ctx.fillText(label, cx, cy + r + 8);
      } else {
        ctx.font = `700 ${Math.round(r * 1.05)}px ${FONT}`;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(dancerNo.get(dancer.id)), cx, cy + 0.5);
      }
      ctx.textAlign = "left";
    }

    // 관객
    ctx.fillStyle = c.sub;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(t("관객"), x0 + CELL_W / 2, flipped ? y0 + HEAD + AUD / 2 : y0 + HEAD + stageH + STAGE_PAD * 2 + AUD / 2);
    ctx.textAlign = "left";

    // 메모
    const lines = noteLines[j];
    if (lines.length) {
      ctx.fillStyle = c.note;
      ctx.font = `13px ${FONT}`;
      const top = y0 + HEAD + stageH + STAGE_PAD * 2 + AUD + 6;
      lines.forEach((line, k) => ctx.fillText(line, x0 + 4, top + NOTE_LINE * k + NOTE_LINE / 2));
    }
  });
  return canvas;
}

/** 장 나누기: 한 장에 SHEET_PAGE_SIZE 개까지, 넘치면 장마다 고르게 (13개 → 7 · 6) */
export function sheetPages(total) {
  const pages = Math.max(1, Math.ceil(total / SHEET_PAGE_SIZE));
  const out = [];
  let from = 0;
  for (let p = 0; p < pages; p += 1) {
    const size = Math.ceil((total - from) / (pages - p));
    out.push({ from, to: from + size });
    from += size;
  }
  return out;
}

/** 대형이 많으면 여러 장으로 */
export function drawFormationPages(doc, options = {}) {
  const ranges = sheetPages(doc.formations.length);
  return ranges.map(({ from, to }, p) => ({
    from,
    to,
    canvas: drawFormationSheet(doc, { ...options, from, to, page: p + 1, pages: ranges.length }),
  }));
}

/** 여러 파일 저장: 폰은 공유 창 한 번에, PC 는 하나씩 내려받기 */
export async function saveBlobs(items) {
  if (items.length === 1) return saveBlob(items[0].blob, items[0].name);
  const files = typeof File !== "undefined" ? items.map((it) => new File([it.blob], it.name, { type: it.blob.type })) : null;
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  if (coarse && files && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return undefined;
    } catch (error) {
      if (error?.name === "AbortError") return undefined;
    }
  }
  for (const it of items) {
    await saveBlob(it.blob, it.name, { download: true });
    // 브라우저가 연속 내려받기를 막지 않게 조금씩 띄운다
    await new Promise((r) => window.setTimeout(r, 400));
  }
  return undefined;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error(t("이미지를 만들지 못했어요."))),
      "image/png",
    );
  });
}
