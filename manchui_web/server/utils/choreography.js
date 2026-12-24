/**
 * 안무(대형) 데이터 검사·정리.
 * 클라이언트가 보낸 값은 모양을 믿지 않고, 허용한 필드만 범위 안으로 맞춰 다시 만든다.
 */
const { isTeamLeader } = require("./teamRoles");

const LIMITS = {
  stageExtraMax: 10,
  marks: 60,
  bpmMin: 30,
  bpmMax: 300,
  beatOffsetMsMax: 3600000,
  tempoChanges: 30,
  /** 템포 구간끼리 이보다 가까우면 버린다 (ms) */
  tempoGapMs: 500,
  title: 60,
  dancers: 60,
  formations: 200,
  name: 30,
  stageMin: 2,
  stageMax: 40,
  holdMsMax: 10 * 60 * 1000,
  transitionMsMax: 60 * 1000,
  note: 500,
  /** 몸 높이: 0 서기 · 1 숙이기 · 2 앉기 · 3 눕기 */
  levelMax: 3,
};

const DEFAULT_STAGE = { width: 10, depth: 8 };
const DEFAULT_HOLD_MS = 4000;
const DEFAULT_TRANSITION_MS = 2000;

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
/** 자리는 { [댄서 id]: 위치 } 로 담는다. 객체에 원래 있는 이름(__proto__ · constructor …)은 id 로 받지 않는다 */
const isCleanId = (id) => ID_RE.test(id) && !(id in {});
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** 대형 편집 권한: leaders(곡장·부곡장만) / members(팀원 모두) */
const EDIT_POLICIES = ["leaders", "members"];

function isTeamMember(team, userId) {
  if (!team || !userId) return false;
  return (team.members || []).some((m) => String(m) === String(userId));
}

function editPolicyOf(team) {
  return EDIT_POLICIES.includes(team?.formationEditPolicy) ? team.formationEditPolicy : "leaders";
}

function canEditChoreography(team, userId) {
  if (!isTeamMember(team, userId)) return false;
  if (isTeamLeader(team, userId)) return true;
  return editPolicyOf(team) === "members";
}

function cleanText(value, max) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

/** 여러 줄 글: 줄바꿈은 두고 나머지 제어 문자만 뺀다 */
function cleanMultiline(value, max) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * 무대: 본무대 + 무대 아래 공간(front · back · left · right, 무대 둘레 바닥) + 돌출 무대(thrust).
 * 사람 위치는 이 모양을 감싼 사각형(stageBounds) 안으로만 자른다.
 */
function cleanStage(stage) {
  const width = round2(clampNumber(stage?.width, LIMITS.stageMin, LIMITS.stageMax, DEFAULT_STAGE.width));
  const depth = round2(clampNumber(stage?.depth, LIMITS.stageMin, LIMITS.stageMax, DEFAULT_STAGE.depth));
  const side = (v) => round2(clampNumber(v, 0, LIMITS.stageExtraMax, 0));
  const front = side(stage?.front);
  const back = side(stage?.back);
  const left = side(stage?.left);
  const right = side(stage?.right);
  const t = stage?.thrust;
  const thrust =
    t && Number(t.depth) > 0
      ? {
          width: round2(clampNumber(t.width, 0.5, width, Math.min(2, width))),
          depth: round2(clampNumber(t.depth, 0.5, LIMITS.stageExtraMax, 1)),
          offset: round2(clampNumber(t.offset, -width / 2, width / 2, 0)),
        }
      : null;
  const base = { width, depth, front, back, left, right, thrust };
  // 격자 한 칸 (m)
  const grid = round2(clampNumber(stage?.grid || 1, 0.3, 2, 1));
  return { ...base, grid, marks: cleanMarks(stage?.marks, stageBounds(base)) };
}

// 마킹(바닥 테이프) + 사물(큐브 · 계단 · 단상 · 기둥, size 배율)
const MARK_SHAPES = new Set(["t", "x", "plus", "line", "dot", "cube", "stairs", "riser", "pillar"]);
const MARK_OBJECTS = new Set(["cube", "stairs", "riser", "pillar"]);
const MARK_ID_RE = /^[a-z0-9_-]{1,40}$/i;
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

/** 무대 마킹: { id, x, y, shape, color } 최대 LIMITS.marks 개 */
function cleanMarks(marks, bounds) {
  if (!Array.isArray(marks)) return [];
  const seen = new Set();
  const out = [];
  for (const m of marks) {
    if (out.length >= LIMITS.marks) break;
    const id = String(m?.id ?? "");
    if (!MARK_ID_RE.test(id) || seen.has(id)) continue;
    const x = Number(m.x);
    const y = Number(m.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    seen.add(id);
    out.push({
      id,
      x: round2(clampNumber(x, bounds.x0, bounds.x1, 0)),
      y: round2(clampNumber(y, bounds.y0, bounds.y1, 0)),
      shape: MARK_SHAPES.has(m.shape) ? m.shape : "t",
      color: HEX_COLOR_RE.test(String(m.color ?? "")) ? String(m.color).toLowerCase() : "#facc15",
      rot: ((Math.round(Number(m.rot) || 0) % 360) + 360) % 360,
    });
    const size = Number(m.size);
    if (MARK_OBJECTS.has(m.shape) && Number.isFinite(size) && size !== 1) {
      out[out.length - 1].size = round2(clampNumber(size, 0.5, 3, 1));
    }
  }
  return out;
}

/** 사람이 갈 수 있는 범위: 무대 아래 공간(앞·뒤·좌·우) · 돌출 무대까지 감싼 사각형. 무대 왼쪽 뒤 모서리가 (0, 0) */
function stageBounds(stage) {
  return {
    x0: 0 - (stage.left || 0),
    x1: stage.width + (stage.right || 0),
    y0: 0 - (stage.back || 0),
    y1: stage.depth + Math.max(stage.front || 0, stage.thrust?.depth || 0),
  };
}

/**
 * @returns {{ ok: true, value: { title, stage, dancers, formations } } | { ok: false, message: string }}
 */
function cleanChoreographyPayload(body, team) {
  const title = cleanText(body?.title, LIMITS.title);
  if (!title) return { ok: false, message: "대형 이름을 입력해 주세요." };

  const stage = cleanStage(body?.stage);
  const bounds = stageBounds(stage);

  const rawDancers = Array.isArray(body?.dancers) ? body.dancers : [];
  if (rawDancers.length > LIMITS.dancers) {
    return { ok: false, message: `인원은 ${LIMITS.dancers}명까지 넣을 수 있어요.` };
  }
  // 개인 대형(team 없음)은 멤버 연결 없이
  const memberIds = new Set((team?.members || []).map((m) => String(m)));
  const dancerIds = new Set();
  const usedMemberIds = new Set();
  const dancers = [];
  for (const raw of rawDancers) {
    const id = String(raw?.id ?? "");
    if (!isCleanId(id) || dancerIds.has(id)) {
      return { ok: false, message: "인원 정보가 올바르지 않아요." };
    }
    dancerIds.add(id);
    // 팀원 연결은 실제 팀원이고, 한 사람에 한 자리일 때만 남긴다
    const memberId = raw?.memberId ? String(raw.memberId) : null;
    const linked = memberId && memberIds.has(memberId) && !usedMemberIds.has(memberId);
    if (linked) usedMemberIds.add(memberId);
    dancers.push({
      id,
      name: cleanText(raw?.name, LIMITS.name) || "이름 없음",
      color: COLOR_RE.test(String(raw?.color ?? "")) ? String(raw.color).toLowerCase() : "#ff655c",
      memberId: linked ? memberId : null,
    });
  }

  const rawFormations = Array.isArray(body?.formations) ? body.formations : [];
  if (rawFormations.length === 0) return { ok: false, message: "대형이 하나 이상 있어야 해요." };
  if (rawFormations.length > LIMITS.formations) {
    return { ok: false, message: `대형은 ${LIMITS.formations}개까지 만들 수 있어요.` };
  }
  const formationIds = new Set();
  const formations = [];
  for (const raw of rawFormations) {
    const id = String(raw?.id ?? "");
    if (!isCleanId(id) || formationIds.has(id)) {
      return { ok: false, message: "대형 정보가 올바르지 않아요." };
    }
    formationIds.add(id);
    const positions = {};
    const rawPositions = raw?.positions && typeof raw.positions === "object" ? raw.positions : {};
    for (const dancerId of dancerIds) {
      const p = rawPositions[dancerId];
      if (!p) continue;
      const x = Number(p.x);
      const y = Number(p.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      positions[dancerId] = {
        x: round2(clampNumber(x, bounds.x0, bounds.x1, 0)),
        y: round2(clampNumber(y, bounds.y0, bounds.y1, 0)),
      };
      // 3D 보기: 보는 방향(도, 0 = 관객 쪽) · 몸 높이. 기본값이면 저장하지 않는다
      const facing = Math.round(Number(p.facing));
      if (Number.isFinite(facing) && ((facing % 360) + 360) % 360 !== 0) {
        positions[dancerId].facing = ((facing % 360) + 360) % 360;
      }
      const level = Math.round(Number(p.level));
      if (Number.isFinite(level) && level > 0) {
        positions[dancerId].level = Math.min(level, LIMITS.levelMax);
      }
    }
    // 동선 휘기: 곡선 가운데 점이 직선 가운데에서 비켜 난 정도 (m)
    const curves = {};
    const rawCurves = raw?.curves && typeof raw.curves === "object" ? raw.curves : {};
    const maxBend = Math.max(bounds.x1 - bounds.x0, bounds.y1 - bounds.y0);
    for (const dancerId of dancerIds) {
      const c = rawCurves[dancerId];
      if (!c) continue;
      const dx = Number(c.dx);
      const dy = Number(c.dy);
      const two = c.dx2 != null && c.dy2 != null;
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0 && !two)) continue;
      curves[dancerId] = {
        dx: round2(clampNumber(dx, -maxBend, maxBend, 0)),
        dy: round2(clampNumber(dy, -maxBend, maxBend, 0)),
      };
      // 점 2개로 휜 동선: 두 번째 점
      const dx2 = Number(c.dx2);
      const dy2 = Number(c.dy2);
      if (c.dx2 != null && c.dy2 != null && Number.isFinite(dx2) && Number.isFinite(dy2)) {
        curves[dancerId].dx2 = round2(clampNumber(dx2, -maxBend, maxBend, 0));
        curves[dancerId].dy2 = round2(clampNumber(dy2, -maxBend, maxBend, 0));
      }
    }
    formations.push({
      id,
      name: cleanText(raw?.name, LIMITS.name),
      holdMs: Math.round(clampNumber(raw?.holdMs, 0, LIMITS.holdMsMax, DEFAULT_HOLD_MS)),
      transitionMs: Math.round(
        clampNumber(raw?.transitionMs, 0, LIMITS.transitionMsMax, DEFAULT_TRANSITION_MS),
      ),
      positions,
      curves,
      // 대형 메모 (편집 권한자가 쓰는 한 개)
      note: cleanMultiline(raw?.note, LIMITS.note),
      // 센터를 직접 정했으면 그 댄서 id (아니면 자동)
      centerId: dancerIds.has(String(raw?.centerId ?? "")) ? String(raw.centerId) : null,
    });
  }

  // 음악 박자: 범위 밖이면 박자 없음으로
  const rawBpm = Number(body?.bpm);
  const bpm =
    body?.bpm != null && Number.isFinite(rawBpm) && rawBpm >= LIMITS.bpmMin && rawBpm <= LIMITS.bpmMax
      ? Math.round(rawBpm * 100) / 100
      : null;
  const beatOffsetMs = Math.round(clampNumber(body?.beatOffsetMs, 0, LIMITS.beatOffsetMsMax, 0));
  const tempoChanges = bpm ? cleanTempoChanges(body?.tempoChanges) : [];

  return { ok: true, value: { title, stage, dancers, formations, bpm, beatOffsetMs, tempoChanges } };
}

/**
 * 곡 중간 템포 바뀜: [{ atMs: 구간 시작, bpm, offsetMs: 그 구간 1박 (곡 전체 기준) }] 시각 순.
 * 곡 처음 · 앞 구간과 tempoGapMs 이상 떨어진 것만 남긴다.
 */
function cleanTempoChanges(list) {
  if (!Array.isArray(list)) return [];
  const items = [];
  for (const raw of list.slice(0, LIMITS.tempoChanges * 2)) {
    const bpm = Number(raw?.bpm);
    const atMs = Number(raw?.atMs);
    if (!Number.isFinite(bpm) || bpm < LIMITS.bpmMin || bpm > LIMITS.bpmMax) continue;
    if (!Number.isFinite(atMs) || atMs <= 0 || atMs > LIMITS.beatOffsetMsMax) continue;
    const offset = Number(raw?.offsetMs);
    items.push({
      atMs: Math.round(atMs),
      bpm: Math.round(bpm * 100) / 100,
      offsetMs: Number.isFinite(offset) ? Math.round(clampNumber(offset, 0, LIMITS.beatOffsetMsMax, atMs)) : Math.round(atMs),
    });
  }
  items.sort((a, b) => a.atMs - b.atMs);
  const kept = [];
  let prev = 0;
  for (const item of items) {
    if (item.atMs - prev < LIMITS.tempoGapMs) continue;
    kept.push(item);
    prev = item.atMs;
    if (kept.length >= LIMITS.tempoChanges) break;
  }
  return kept;
}

module.exports = {
  LIMITS,
  DEFAULT_STAGE,
  DEFAULT_HOLD_MS,
  DEFAULT_TRANSITION_MS,
  EDIT_POLICIES,
  editPolicyOf,
  canEditChoreography,
  isTeamMember,
  cleanText,
  cleanMultiline,
  cleanChoreographyPayload,
};
