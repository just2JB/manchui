/**
 * 대형 편집기 데이터 도우미 (순수 함수).
 *
 * 문서 모양 (서버 Choreography 와 같음)
 *   { title, stage: { width, depth }, dancers: [{ id, name, color, memberId }],
 *     formations: [{ id, name, holdMs, transitionMs, positions: { [dancerId]: { x, y } } }] }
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
      return { ...formation, positions };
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

/** 이동 중인 위치 (부드럽게 가속·감속) */
export function interpolatePositions(from, to, progress) {
  const p = easeInOut(progress);
  const result = {};
  for (const [id, b] of Object.entries(to)) {
    const a = from[id];
    result[id] = a ? { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p } : b;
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
