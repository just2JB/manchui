/**
 * 대형 편집기 데이터 도우미 (순수 함수).
 *
 * 문서 모양 (서버 Choreography 와 같음)
 *   { title, stage: { width, depth }, dancers: [{ id, name, color, memberId }],
 *     formations: [{ id, name, holdMs, transitionMs, positions: { [dancerId]: { x, y } },
 *                    curves?: { [dancerId]: { dx, dy } } }] }
 *   curves: 앞 대형 → 이 대형으로 오는 동선을 휘게 하는 값. 동선 가운데 점이
 *           직선 가운데에서 (dx, dy) 만큼 비켜 있다 (없으면 직선).
 *
 * 좌표는 미터. 관객이 보는 방향 기준으로 x 는 왼쪽→오른쪽, y 는 무대 뒤→앞(관객 쪽).
 * 문서는 바꾸지 않고 항상 새 객체를 돌려준다 (되돌리기 기록에 그대로 쌓기 위해).
 */

export const DEFAULT_STAGE = { width: 10, depth: 8 };
export const STAGE_MIN = 2;
export const STAGE_MAX = 40;
export const MAX_DANCERS = 60;
export const MAX_FORMATIONS = 200;
export const NAME_MAX = 30;
export const TITLE_MAX = 60;
export const DEFAULT_HOLD_MS = 4000;
export const DEFAULT_TRANSITION_MS = 2000;
/** 그리드 스냅 간격 (m) */
export const SNAP_STEP = 0.5;
/** 댄서 점 반지름 (m) */
export const DANCER_RADIUS = 0.3;

export const DANCER_COLORS = [
  "#ff655c",
  "#ffa94d",
  "#ffd43b",
  "#8ce99a",
  "#38d9a9",
  "#66d9e8",
  "#74c0fc",
  "#9775fa",
  "#e599f7",
  "#f8f9fa",
];

export function makeId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

const round2 = (n) => Math.round(n * 100) / 100;

export function clampToStage(point, stage) {
  return {
    x: round2(Math.min(stage.width, Math.max(0, point.x))),
    y: round2(Math.min(stage.depth, Math.max(0, point.y))),
  };
}

export function snapValue(value, step = SNAP_STEP) {
  return Math.round(value / step) * step;
}

export function nextDancerColor(dancers) {
  return DANCER_COLORS[dancers.length % DANCER_COLORS.length];
}

/** n 명을 무대 가운데에 줄 맞춰 세운 좌표 (한 줄 최대 6명, 1.5m 간격) */
export function spreadPositions(count, stage) {
  const perRow = Math.min(6, Math.max(1, count));
  const rows = Math.ceil(count / perRow);
  const gapX = Math.min(1.5, stage.width / (perRow + 1));
  const gapY = Math.min(1.5, stage.depth / (rows + 1));
  const result = [];
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const col = i % perRow;
    const x = stage.width / 2 + (col - (inRow - 1) / 2) * gapX;
    const y = stage.depth / 2 + (row - (rows - 1) / 2) * gapY;
    result.push(clampToStage({ x, y }, stage));
  }
  return result;
}

/** 이미 선 사람들과 겹치지 않는 빈 자리 (가운데에서 가까운 순으로 찾음) */
export function findFreeSpot(occupied, stage, minGap = 0.9) {
  const margin = Math.min(1, stage.width / 4, stage.depth / 4);
  const candidates = [];
  for (let x = margin; x <= stage.width - margin + 1e-6; x += SNAP_STEP) {
    for (let y = margin; y <= stage.depth - margin + 1e-6; y += SNAP_STEP) {
      candidates.push({ x, y });
    }
  }
  const cx = stage.width / 2;
  const cy = stage.depth / 2;
  candidates.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  const free = candidates.find((c) =>
    occupied.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= minGap),
  );
  return clampToStage(free ?? { x: cx, y: cy }, stage);
}

export function createFormation(name = "", positions = {}) {
  return {
    id: makeId("f"),
    name,
    holdMs: DEFAULT_HOLD_MS,
    transitionMs: DEFAULT_TRANSITION_MS,
    positions,
  };
}

/** 새 안무: 넘겨준 사람들을 줄 세운 대형 하나로 시작 */
export function createInitialDoc(title, people = []) {
  const stage = { ...DEFAULT_STAGE };
  const dancers = people.slice(0, MAX_DANCERS).map((person, i) => ({
    id: makeId("d"),
    name: String(person.name || `인원 ${i + 1}`).slice(0, NAME_MAX),
    color: DANCER_COLORS[i % DANCER_COLORS.length],
    memberId: person.memberId ?? null,
  }));
  const spots = spreadPositions(dancers.length, stage);
  const positions = Object.fromEntries(dancers.map((d, i) => [d.id, spots[i]]));
  return { title, stage, dancers, formations: [createFormation("", positions)] };
}

/** 저장·비교에 쓰는 편집 대상만 */
export function pickDoc(choreo) {
  return {
    title: choreo.title,
    audioAssetId: choreo.audioAssetId ?? null,
    bpm: cleanBpm(choreo.bpm),
    beatOffsetMs: Math.max(0, Math.round(Number(choreo.beatOffsetMs) || 0)),
    stage: { ...DEFAULT_STAGE, ...(choreo.stage || {}) },
    dancers: Array.isArray(choreo.dancers) ? choreo.dancers : [],
    formations:
      Array.isArray(choreo.formations) && choreo.formations.length > 0
        ? choreo.formations
        : [createFormation()],
  };
}

export function formationLabel(formation, index) {
  return formation?.name ? formation.name : `대형 ${index + 1}`;
}

/* ───────── 인원 ───────── */

/**
 * 인원 추가. 모든 대형에 빈 자리를 찾아 넣는다.
 * @param {{ name: string, memberId?: string|null }[]} people
 * @returns {{ doc, addedIds: string[] }}
 */
export function addDancers(doc, people) {
  const room = MAX_DANCERS - doc.dancers.length;
  const list = people.slice(0, Math.max(0, room));
  if (list.length === 0) return { doc, addedIds: [] };
  const dancers = [...doc.dancers];
  const added = [];
  for (const person of list) {
    const dancer = {
      id: makeId("d"),
      name: String(person.name || "이름 없음").slice(0, NAME_MAX),
      color: nextDancerColor(dancers),
      memberId: person.memberId ?? null,
    };
    dancers.push(dancer);
    added.push(dancer);
  }
  const formations = doc.formations.map((formation) => {
    const positions = { ...formation.positions };
    for (const dancer of added) {
      positions[dancer.id] = findFreeSpot(Object.values(positions), doc.stage);
    }
    return { ...formation, positions };
  });
  return { doc: { ...doc, dancers, formations }, addedIds: added.map((d) => d.id) };
}

export function removeDancers(doc, ids) {
  const drop = new Set(ids);
  if (drop.size === 0) return doc;
  return {
    ...doc,
    dancers: doc.dancers.filter((d) => !drop.has(d.id)),
    formations: doc.formations.map((formation) => {
      const positions = {};
      for (const [id, p] of Object.entries(formation.positions)) {
        if (!drop.has(id)) positions[id] = p;
      }
      if (!formation.curves) return { ...formation, positions };
      const curves = {};
      for (const [id, c] of Object.entries(formation.curves)) {
        if (!drop.has(id)) curves[id] = c;
      }
      return { ...formation, positions, curves };
    }),
  };
}

export function updateDancers(doc, ids, patch) {
  const target = new Set(ids);
  return {
    ...doc,
    dancers: doc.dancers.map((d) => (target.has(d.id) ? { ...d, ...patch } : d)),
  };
}

/* ───────── 배치 ───────── */

/** 한 대형에서 여러 명 위치를 한꺼번에 바꾼다. moves: { [dancerId]: {x,y} } */
export function setPositions(doc, formationIndex, moves) {
  const formations = doc.formations.map((formation, i) => {
    if (i !== formationIndex) return formation;
    const positions = { ...formation.positions };
    for (const [id, p] of Object.entries(moves)) positions[id] = clampToStage(p, doc.stage);
    return { ...formation, positions };
  });
  return { ...doc, formations };
}

/** 무대 크기 변경: 무대 밖으로 나간 사람은 안쪽으로 */
export function resizeStage(doc, stage) {
  const next = {
    width: Math.min(STAGE_MAX, Math.max(STAGE_MIN, Number(stage.width) || DEFAULT_STAGE.width)),
    depth: Math.min(STAGE_MAX, Math.max(STAGE_MIN, Number(stage.depth) || DEFAULT_STAGE.depth)),
  };
  return {
    ...doc,
    stage: next,
    formations: doc.formations.map((formation) => ({
      ...formation,
      positions: Object.fromEntries(
        Object.entries(formation.positions).map(([id, p]) => [id, clampToStage(p, next)]),
      ),
    })),
  };
}

/* ───────── 대형 ───────── */

/** index 뒤에 그 대형을 복사해 넣는다 */
export function duplicateFormation(doc, index) {
  if (doc.formations.length >= MAX_FORMATIONS) return doc;
  const source = doc.formations[index];
  const copy = {
    ...createFormation(""),
    holdMs: source.holdMs,
    transitionMs: source.transitionMs,
    positions: { ...source.positions },
  };
  const formations = [...doc.formations];
  formations.splice(index + 1, 0, copy);
  return { ...doc, formations };
}

export function removeFormation(doc, index) {
  if (doc.formations.length <= 1) return doc;
  return { ...doc, formations: doc.formations.filter((_, i) => i !== index) };
}

export function moveFormation(doc, from, to) {
  if (to < 0 || to >= doc.formations.length || from === to) return doc;
  const formations = [...doc.formations];
  const [item] = formations.splice(from, 1);
  formations.splice(to, 0, item);
  return { ...doc, formations };
}

export function renameFormation(doc, index, name) {
  return {
    ...doc,
    formations: doc.formations.map((f, i) =>
      i === index ? { ...f, name: String(name).slice(0, NAME_MAX) } : f,
    ),
  };
}

/* ───────── 시간 (타임라인) ─────────
 * 대형은 빈틈 없이 이어진다: 대형 i 는 start_i 부터 holdMs 동안.
 *   start_0 = 0,  start_i = start_{i-1} + hold_{i-1}
 * 대형이 바뀌는 순간부터 짧게(최대 MOVE_MS, 대형 길이의 절반까지) 앞 대형 → 이 대형으로
 * 스윽 움직이고(arrive 에 도착), 나머지 시간은 그 자리에 머문다.
 * (저장된 transitionMs 는 더 이상 쓰지 않는다)
 */
export const MIN_HOLD_MS = 250;
export const MAX_HOLD_MS = 10 * 60 * 1000;
export const MOVE_MS = 800;

const holdOf = (f) => Math.max(0, Number(f?.holdMs) || 0);

/** 대형마다 { start, end, arrive(자리에 다 도착한 때) } */
export function formationTimes(doc) {
  const times = [];
  let cursor = 0;
  doc.formations.forEach((formation, i) => {
    const start = cursor;
    const end = start + holdOf(formation);
    const arrive = i === 0 ? start : start + Math.min(MOVE_MS, (end - start) / 2);
    times.push({ start, end, arrive });
    cursor = end;
  });
  return times;
}

export function totalDurationMs(doc) {
  const times = formationTimes(doc);
  return times.length ? times[times.length - 1].end : 0;
}

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/**
 * 시간 t 에 무대가 어떤 모습인지.
 * @returns {{ index: number, moving: boolean, fromIndex: number|null, progress: number }}
 *   moving 이면 fromIndex → index 로 progress(0~1) 만큼 이동 중
 */
export function stateAt(doc, t, times = formationTimes(doc)) {
  const last = times.length - 1;
  for (let i = 0; i <= last; i += 1) {
    const { start, end, arrive } = times[i];
    if (t >= end && i !== last) continue;
    if (i > 0 && t < arrive) {
      const span = arrive - start;
      const progress = span > 0 ? Math.min(1, Math.max(0, (t - start) / span)) : 1;
      return { index: i, moving: true, fromIndex: i - 1, progress };
    }
    return { index: i, moving: false, fromIndex: null, progress: 1 };
  }
  return { index: 0, moving: false, fromIndex: null, progress: 1 };
}

/* ───────── 휜 동선 (2차 베지어) ───────── */

/** 이만큼보다 덜 휘면 직선으로 본다 (m) */
export const CURVE_SNAP = 0.08;

/** 동선 a→b 의 조절점. bend: 곡선 가운데 점이 직선 가운데에서 비켜 난 정도 */
export function curveControl(a, b, bend) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  if (!bend) return { x: mx, y: my };
  // 베지어 가운데 점 = (a + 2c + b) / 4 → c = 가운데 + 2 × bend
  return { x: mx + bend.dx * 2, y: my + bend.dy * 2 };
}

/** 곡선 위 t(0~1) 지점 */
export function curvePoint(a, b, control, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
  };
}

/**
 * 대형 index 로 오는 dancerId 의 동선을 휘게 한다. bend 가 null 이거나 아주 작으면 직선.
 * 곡선 가운데 점은 무대 안에 있게 맞춘다.
 */
export function setCurve(doc, index, dancerId, bend) {
  const formation = doc.formations[index];
  const prev = doc.formations[index - 1];
  if (!formation || !prev) return doc;
  const a = prev.positions[dancerId];
  const b = formation.positions[dancerId];
  const curves = { ...(formation.curves ?? {}) };
  if (!a || !b || !bend || Math.hypot(bend.dx, bend.dy) < CURVE_SNAP) {
    delete curves[dancerId];
  } else {
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const peak = clampToStage({ x: mid.x + bend.dx, y: mid.y + bend.dy }, doc.stage);
    curves[dancerId] = {
      dx: Math.round((peak.x - mid.x) * 100) / 100,
      dy: Math.round((peak.y - mid.y) * 100) / 100,
    };
  }
  const formations = [...doc.formations];
  formations[index] = { ...formation, curves };
  return { ...doc, formations };
}

/** 이동 중인 위치 (부드럽게 가속·감속). curves 가 있으면 휜 길을 따라간다 */
export function interpolatePositions(from, to, progress, curves) {
  const p = easeInOut(progress);
  const result = {};
  for (const [id, b] of Object.entries(to)) {
    const a = from[id];
    if (!a) {
      result[id] = b;
      continue;
    }
    const bend = curves?.[id];
    result[id] = bend
      ? curvePoint(a, b, curveControl(a, b, bend), p)
      : { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
  }
  return result;
}

export function setFormationTiming(doc, index, patch) {
  return {
    ...doc,
    formations: doc.formations.map((f, i) => {
      if (i !== index) return f;
      const next = { ...f };
      if (patch.holdMs != null) {
        next.holdMs = Math.round(Math.min(MAX_HOLD_MS, Math.max(MIN_HOLD_MS, patch.holdMs)));
      }
      return next;
    }),
  };
}

export function formatTime(ms) {
  const total = Math.max(0, ms) / 1000;
  const min = Math.floor(total / 60);
  const sec = total - min * 60;
  return `${min}:${sec.toFixed(1).padStart(4, "0")}`;
}

/** 재생 설정 */
export const RATE_MIN = 0.25;
export const RATE_MAX = 2;
export const RATE_STEP = 0.05;
/** 빠른 선택 버튼 */
export const RATE_PRESETS = [0.5, 0.75, 1, 1.25, 1.5];

/** 배속을 허용 범위 · 0.05 단위로 맞춘다 */
export function clampRate(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  const stepped = Math.round(n / RATE_STEP) * RATE_STEP;
  return Math.round(Math.min(RATE_MAX, Math.max(RATE_MIN, stepped)) * 100) / 100;
}

/** 1 → "1x", 0.85 → "0.85x" */
export function formatRate(value) {
  return `${Number(value.toFixed(2))}x`;
}

/** 재생 전 카운트: 박자(BPM)가 있으면 박 수, 없으면 초 */
export const COUNTDOWN_OPTIONS = [0, 4, 8];

/* ───────── 박자 (8카운트) ─────────
 * bpm: 분당 박 수, beatOffsetMs: 1카운트의 1박이 나오는 시각.
 * 박 번호 index 는 첫 박이 0, 그 앞은 음수. 8박이 한 묶음(1카운트 = 1~8).
 */
export const BPM_MIN = 30;
export const BPM_MAX = 300;

/** 범위 밖이거나 숫자가 아니면 null (박자 없음) */
export function cleanBpm(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < BPM_MIN || n > BPM_MAX) return null;
  return Math.round(n * 100) / 100;
}

export function beatLengthMs(bpm) {
  return 60000 / bpm;
}

export function beatIndexAt(timeMs, bpm, offsetMs) {
  return Math.floor((timeMs - offsetMs) / beatLengthMs(bpm) + 1e-6);
}

export function beatTime(index, bpm, offsetMs) {
  return offsetMs + index * beatLengthMs(bpm);
}

/** 박 번호 → { eight: 몇 번째 8카운트(1부터), beat: 1~8 } */
export function countOf(index) {
  return { eight: Math.floor(index / 8) + 1, beat: (((index % 8) + 8) % 8) + 1 };
}

/* ───────── 프리셋 대형 ─────────
 * 모양은 "칸" 단위(옆 사람과 1칸)로 만들고, 무대에 맞춰 줄이거나(최대 PRESET_GAP m) 가운데에 놓는다.
 * y 가 클수록 관객 쪽(앞).
 */

/** 옆 사람과 이 간격보다 넓게는 벌리지 않는다 (m) */
const PRESET_GAP = 1.2;
/** 무대 가장자리 여백 (m) */
const PRESET_MARGIN = 0.5;

/** 한 줄 k 명의 x (가운데 0) */
const rowOf = (k) => Array.from({ length: k }, (_, i) => i - (k - 1) / 2);

/** 앞→뒤 줄 크기대로 세운다. stagger 면 같은 크기 줄은 반 칸씩 엇갈린다 */
function rowsShape(sizes, { stagger = false, rowGap = 1 } = {}) {
  const spots = [];
  sizes.forEach((k, r) => {
    const shift = stagger && r % 2 === 1 && k === sizes[0] ? 0.5 : 0;
    rowOf(k).forEach((x) => spots.push({ x: x + shift, y: -r * rowGap }));
  });
  return spots;
}

/** n 을 rows 줄로, 줄마다 1명 이하 차이가 나게 나누는 모든 경우 (앞→뒤) */
function evenSplits(n, rows) {
  if (rows > n) return [];
  const base = Math.floor(n / rows);
  const extra = n - base * rows;
  const result = [];
  const pick = (left, acc) => {
    if (acc.length === rows) {
      if (left === 0) result.push(acc);
      return;
    }
    for (const add of [1, 0]) {
      if (add > left) continue;
      pick(left - add, [...acc, base + add]);
    }
  };
  pick(extra, []);
  return result;
}

/** 앞쪽부터 1, 2, 3 … 명씩. 남는 사람은 뒷줄부터 한 명씩 더한다 (1·2·3 + 1 → 1·2·4) */
function pyramidSizes(n) {
  const sizes = [];
  let total = 0;
  for (let k = 1; total + k <= n; k += 1) {
    sizes.push(k);
    total += k;
  }
  let left = n - total;
  for (let r = sizes.length - 1; left > 0; r = r === 0 ? sizes.length - 1 : r - 1) {
    sizes[r] += 1;
    left -= 1;
  }
  return sizes;
}

/** 마름모: 가운데에서 가까운 격자점부터 (|x|+|y| 가 작은 순, 같으면 앞·가운데 먼저) */
function diamondShape(n) {
  const k = Math.ceil(Math.sqrt(n)) + 1;
  const points = [];
  for (let i = -k; i <= k; i += 1) {
    for (let j = -k; j <= k; j += 1) points.push({ i, j });
  }
  points.sort(
    (a, b) =>
      Math.abs(a.i) + Math.abs(a.j) - (Math.abs(b.i) + Math.abs(b.j)) || b.j - a.j || Math.abs(a.i) - Math.abs(b.i),
  );
  return points.slice(0, n).map(({ i, j }) => ({ x: i, y: j * 0.8 }));
}

const label = (sizes) => sizes.join("·");

/**
 * 카테고리 → 모양 → (인원수에 따라) 여러 가지.
 * variants(n) 은 [{ key, label, spots(칸 단위) }]. 인원수에 안 맞으면 빈 배열.
 */
export const PRESET_CATEGORIES = [
  {
    id: "rows",
    label: "줄",
    presets: [
      { id: "line", label: "한 줄", variants: (n) => [{ key: "1", label: "", spots: rowsShape([n]) }] },
      {
        id: "column",
        label: "세로 한 줄",
        variants: (n) => (n < 2 ? [] : [{ key: "1", label: "", spots: rowOf(n).map((y) => ({ x: 0, y: -y - (n - 1) / 2 })) }]),
      },
      {
        id: "twoRows",
        label: "두 줄",
        variants: (n) =>
          n < 3 ? [] : evenSplits(n, 2).map((s) => ({ key: label(s), label: `앞 ${s[0]} · 뒤 ${s[1]}`, spots: rowsShape(s) })),
      },
      {
        id: "twoRowsStagger",
        label: "두 줄 엇갈림",
        variants: (n) =>
          n < 4
            ? []
            : evenSplits(n, 2).map((s) => ({
                key: label(s),
                label: `앞 ${s[0]} · 뒤 ${s[1]}`,
                spots: rowsShape(s, { stagger: true }),
              })),
      },
      {
        id: "threeRows",
        label: "세 줄",
        variants: (n) =>
          n < 5 ? [] : evenSplits(n, 3).map((s) => ({ key: label(s), label: `앞부터 ${label(s)}`, spots: rowsShape(s, { stagger: true }) })),
      },
    ],
  },
  {
    id: "triangle",
    label: "V · 삼각",
    presets: [
      {
        id: "v",
        label: "V자",
        variants: (n) =>
          n < 3 ? [] : [{ key: "1", label: "", spots: rowOf(n).map((x) => ({ x, y: -Math.abs(x) * 0.7 })) }],
      },
      {
        id: "invV",
        label: "역V자",
        variants: (n) =>
          n < 3 ? [] : [{ key: "1", label: "", spots: rowOf(n).map((x) => ({ x, y: Math.abs(x) * 0.7 })) }],
      },
      {
        id: "pyramid",
        label: "피라미드",
        variants: (n) => {
          if (n < 3) return [];
          const s = pyramidSizes(n);
          return [{ key: label(s), label: `앞부터 ${label(s)}`, spots: rowsShape(s) }];
        },
      },
      {
        id: "invPyramid",
        label: "역피라미드",
        variants: (n) => {
          if (n < 3) return [];
          const s = pyramidSizes(n).reverse();
          return [{ key: label(s), label: `앞부터 ${label(s)}`, spots: rowsShape(s) }];
        },
      },
    ],
  },
  {
    id: "diagonal",
    label: "사선",
    presets: [
      {
        id: "diagRight",
        label: "대각선 ↘",
        variants: (n) => (n < 2 ? [] : [{ key: "1", label: "", spots: rowOf(n).map((t) => ({ x: t * 0.8, y: t * 0.6 })) }]),
      },
      {
        id: "diagLeft",
        label: "대각선 ↙",
        variants: (n) => (n < 2 ? [] : [{ key: "1", label: "", spots: rowOf(n).map((t) => ({ x: -t * 0.8, y: t * 0.6 })) }]),
      },
      {
        id: "zigzag",
        label: "지그재그",
        variants: (n) =>
          n < 3
            ? []
            : [
                { key: "a", label: "왼쪽 끝 앞", spots: rowOf(n).map((x, i) => ({ x, y: i % 2 === 0 ? 0 : -0.8 })) },
                { key: "b", label: "왼쪽 끝 뒤", spots: rowOf(n).map((x, i) => ({ x, y: i % 2 === 0 ? -0.8 : 0 })) },
              ],
      },
    ],
  },
  {
    id: "round",
    label: "원 · 곡선",
    presets: [
      {
        id: "circle",
        label: "원",
        variants: (n) => {
          if (n < 3) return [];
          const r = n / (2 * Math.PI);
          const ring = (count, offset) =>
            Array.from({ length: count }, (_, i) => {
              const a = Math.PI / 2 + offset + (2 * Math.PI * i) / count;
              return { x: Math.cos(a) * Math.max(r, 0.8), y: Math.sin(a) * Math.max(r, 0.8) };
            });
          const list = [{ key: "ring", label: "", spots: ring(n, 0) }];
          if (n >= 5) {
            // 가운데 한 명 + 둘레
            const outer = n - 1;
            const ro = Math.max(outer / (2 * Math.PI), 1);
            list.push({
              key: "center",
              label: "가운데 1명",
              spots: [
                { x: 0, y: 0 },
                ...Array.from({ length: outer }, (_, i) => {
                  const a = Math.PI / 2 + Math.PI / outer + (2 * Math.PI * i) / outer;
                  return { x: Math.cos(a) * ro, y: Math.sin(a) * ro };
                }),
              ],
            });
          }
          return list;
        },
      },
      {
        id: "arcBack",
        label: "반원 (관객 감싸기)",
        variants: (n) => {
          if (n < 3) return [];
          const r = Math.max((n - 1) / Math.PI, 1);
          return [
            {
              key: "1",
              label: "",
              spots: Array.from({ length: n }, (_, i) => {
                const a = Math.PI * (i / (n - 1));
                return { x: -Math.cos(a) * r, y: -Math.sin(a) * r };
              }),
            },
          ];
        },
      },
      {
        id: "arcFront",
        label: "아치 (앞으로 볼록)",
        variants: (n) => {
          if (n < 3) return [];
          const r = Math.max((n - 1) / Math.PI, 1);
          return [
            {
              key: "1",
              label: "",
              spots: Array.from({ length: n }, (_, i) => {
                const a = Math.PI * (i / (n - 1));
                return { x: -Math.cos(a) * r, y: Math.sin(a) * r };
              }),
            },
          ];
        },
      },
    ],
  },
  {
    id: "block",
    label: "블록",
    presets: [
      {
        id: "grid",
        label: "바둑판",
        variants: (n) => {
          if (n < 4) return [];
          const list = [];
          const around = Math.round(Math.sqrt(n));
          for (let cols = Math.max(2, around - 1); cols <= Math.min(n - 1, around + 1); cols += 1) {
            const rows = Math.ceil(n / cols);
            const sizes = Array.from({ length: rows }, (_, r) => Math.min(cols, n - r * cols));
            list.push({ key: `${cols}`, label: `${cols}열 × ${rows}줄`, spots: rowsShape(sizes) });
          }
          return list;
        },
      },
      {
        id: "checker",
        label: "체커 (엇갈림)",
        variants: (n) => {
          if (n < 5) return [];
          const list = [];
          const around = Math.round(Math.sqrt(n));
          for (let cols = Math.max(2, around - 1); cols <= Math.min(n - 1, around + 1); cols += 1) {
            // 줄마다 cols, cols-1 번갈아
            const sizes = [];
            let left = n;
            for (let r = 0; left > 0; r += 1) {
              const take = Math.min(r % 2 === 0 ? cols : cols - 1, left);
              sizes.push(take);
              left -= take;
            }
            list.push({ key: `${cols}`, label: `앞부터 ${label(sizes)}`, spots: rowsShape(sizes, { rowGap: 0.8 }) });
          }
          return list;
        },
      },
      {
        id: "diamond",
        label: "마름모",
        variants: (n) => (n < 4 ? [] : [{ key: "1", label: "", spots: diamondShape(n) }]),
      },
    ],
  },
];

/** 양쪽 끝에 빠진 사람을 세울 때, 프리셋은 이만큼 안쪽에만 놓는다 (m) */
export const SIDE_LANE = 1.2;

/** 칸 단위 모양을 무대 가운데에, 무대에 들어가게 놓는다. padX: 좌우 여백 */
function fitToStage(shape, stage, padX = PRESET_MARGIN) {
  if (shape.length === 0) return [];
  const xs = shape.map((p) => p.x);
  const ys = shape.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const room = { w: Math.max(0.5, stage.width - padX * 2), h: Math.max(0.5, stage.depth - PRESET_MARGIN * 2) };
  const scale = Math.min(PRESET_GAP, maxX > minX ? room.w / (maxX - minX) : PRESET_GAP, maxY > minY ? room.h / (maxY - minY) : PRESET_GAP);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return shape.map((p) =>
    clampToStage(
      {
        x: Math.round((stage.width / 2 + (p.x - cx) * scale) * 100) / 100,
        y: Math.round((stage.depth / 2 + (p.y - cy) * scale) * 100) / 100,
      },
      stage,
    ),
  );
}

/**
 * n 명에게 맞는 프리셋을 카테고리별로: [{ id, label, items: [{ key, presetLabel, label, spots(m) }] }]
 * withSides: 양쪽 끝에 빠진 사람이 서면 프리셋은 그 안쪽에만 놓는다
 */
export function presetCatalog(n, stage, { withSides = false } = {}) {
  const padX = withSides ? Math.min(SIDE_LANE + PRESET_MARGIN, stage.width / 3) : PRESET_MARGIN;
  if (n <= 0) return [];
  return PRESET_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label,
    items: category.presets.flatMap((preset) =>
      preset.variants(n).map((variant) => ({
        key: `${preset.id}:${variant.key}`,
        presetLabel: preset.label,
        label: variant.label,
        spots: fitToStage(variant.spots, stage, padX),
      })),
    ),
  })).filter((category) => category.items.length > 0);
}

/**
 * 프리셋에서 빠진 사람을 무대 양쪽 끝에 세운다.
 * 원래 왼쪽에 있던 사람부터 왼쪽 끝, 나머지는 오른쪽 끝 (각 줄은 원래 앞뒤 순서대로).
 */
export function sidePositions(dancers, stage, reference = {}) {
  if (dancers.length === 0) return {};
  const people = dancers
    .map((d, i) => ({ id: d.id, p: reference[d.id] ?? { x: i, y: 0 } }))
    .sort((a, b) => a.p.x - b.p.x || a.p.y - b.p.y);
  const leftCount = Math.ceil(people.length / 2);
  const edge = Math.min(0.5, stage.width / 6);
  const groups = [
    { list: people.slice(0, leftCount), x: edge },
    { list: people.slice(leftCount), x: stage.width - edge },
  ];
  const result = {};
  for (const { list, x } of groups) {
    const ordered = [...list].sort((a, b) => a.p.y - b.p.y);
    const k = ordered.length;
    const step = k > 1 ? Math.min(1, (stage.depth - 1) / (k - 1)) : 0;
    const top = stage.depth / 2 - (step * (k - 1)) / 2;
    ordered.forEach((person, i) => {
      result[person.id] = clampToStage(
        { x: Math.round(x * 100) / 100, y: Math.round((top + step * i) * 100) / 100 },
        stage,
      );
    });
  }
  return result;
}

/** 센터 자리: 가운데에 가깝고, 같으면 앞쪽 */
function centerSeatIndex(spots, stage) {
  const maxY = Math.max(...spots.map((p) => p.y));
  let best = 0;
  let bestScore = Infinity;
  spots.forEach((p, i) => {
    const score = Math.abs(p.x - stage.width / 2) + (maxY - p.y) * 0.6;
    if (score < bestScore - 1e-6) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/**
 * 자리(spots)에 사람을 앉힌다.
 * - centerId 가 있으면 그 사람을 센터 자리(가운데·앞)에
 * - 나머지는 동선이 덜 엉키게, 기준 대형에서 왼쪽에 있던 사람을 왼쪽 자리에 (같으면 뒤→앞)
 */
export function assignSpots(spots, dancers, stage, reference = {}, centerId = null) {
  const seats = [...spots];
  const result = {};
  let people = dancers.map((d, i) => ({ id: d.id, p: reference[d.id] ?? { x: i, y: 0 } }));
  if (centerId && people.some((person) => person.id === centerId) && seats.length > 0) {
    const [seat] = seats.splice(centerSeatIndex(seats, stage), 1);
    result[centerId] = seat;
    people = people.filter((person) => person.id !== centerId);
  }
  const order = (a, b) => a.x - b.x || a.y - b.y;
  people.sort((a, b) => order(a.p, b.p));
  seats.sort(order);
  people.forEach((person, i) => {
    if (seats[i]) result[person.id] = seats[i];
  });
  return result;
}

/** index 뒤에 새 대형(positions)을 넣는다 */
export function insertFormation(doc, index, positions, holdMs) {
  if (doc.formations.length >= MAX_FORMATIONS) return doc;
  const formation = { ...createFormation("", positions) };
  if (holdMs != null) formation.holdMs = holdMs;
  const formations = [...doc.formations];
  formations.splice(index + 1, 0, formation);
  return { ...doc, formations };
}

/* ───────── 간격 (여러 명 골랐을 때) ───────── */

/**
 * 고른 사람들의 간격을 가운데를 기준으로 factor 배 한다.
 * 넓힐 때 무대 밖으로 나가게 되면 가능한 만큼만 넓힌다. 너무 모이면 더 줄이지 않는다.
 */
export function scaleSpacing(doc, index, ids, factor) {
  const formation = doc.formations[index];
  if (!formation) return doc;
  const points = ids.map((id) => [id, formation.positions[id]]).filter(([, p]) => p);
  if (points.length < 2) return doc;
  const c = {
    x: points.reduce((s, [, p]) => s + p.x, 0) / points.length,
    y: points.reduce((s, [, p]) => s + p.y, 0) / points.length,
  };
  const spread = Math.max(...points.map(([, p]) => Math.hypot(p.x - c.x, p.y - c.y)));
  if (factor < 1 && spread * factor < 0.15) return doc;
  let f = factor;
  if (f > 1) {
    const { width, depth } = doc.stage;
    for (const [, p] of points) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      if (dx > 0) f = Math.min(f, (width - c.x) / dx);
      if (dx < 0) f = Math.min(f, -c.x / dx);
      if (dy > 0) f = Math.min(f, (depth - c.y) / dy);
      if (dy < 0) f = Math.min(f, -c.y / dy);
    }
    if (f <= 1.001) return doc;
  }
  const moves = Object.fromEntries(
    points.map(([id, p]) => [
      id,
      {
        x: Math.round((c.x + (p.x - c.x) * f) * 100) / 100,
        y: Math.round((c.y + (p.y - c.y) * f) * 100) / 100,
      },
    ]),
  );
  return setPositions(doc, index, moves);
}
