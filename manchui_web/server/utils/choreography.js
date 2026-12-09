/**
 * 안무(대형) 데이터 검사·정리.
 * 클라이언트가 보낸 값은 모양을 믿지 않고, 허용한 필드만 범위 안으로 맞춰 다시 만든다.
 */
const { isTeamLeader } = require("./teamRoles");

const LIMITS = {
  bpmMin: 30,
  bpmMax: 300,
  beatOffsetMsMax: 3600000,
  title: 60,
  dancers: 60,
  formations: 200,
  name: 30,
  stageMin: 2,
  stageMax: 40,
  holdMsMax: 10 * 60 * 1000,
  transitionMsMax: 60 * 1000,
};

const DEFAULT_STAGE = { width: 10, depth: 8 };
const DEFAULT_HOLD_MS = 4000;
const DEFAULT_TRANSITION_MS = 2000;

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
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

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function cleanStage(stage) {
  return {
    width: round2(clampNumber(stage?.width, LIMITS.stageMin, LIMITS.stageMax, DEFAULT_STAGE.width)),
    depth: round2(clampNumber(stage?.depth, LIMITS.stageMin, LIMITS.stageMax, DEFAULT_STAGE.depth)),
  };
}

/**
 * @returns {{ ok: true, value: { title, stage, dancers, formations } } | { ok: false, message: string }}
 */
function cleanChoreographyPayload(body, team) {
  const title = cleanText(body?.title, LIMITS.title);
  if (!title) return { ok: false, message: "대형 이름을 입력해 주세요." };

  const stage = cleanStage(body?.stage);

  const rawDancers = Array.isArray(body?.dancers) ? body.dancers : [];
  if (rawDancers.length > LIMITS.dancers) {
    return { ok: false, message: `인원은 ${LIMITS.dancers}명까지 넣을 수 있어요.` };
  }
  const memberIds = new Set((team.members || []).map((m) => String(m)));
  const dancerIds = new Set();
  const usedMemberIds = new Set();
  const dancers = [];
  for (const raw of rawDancers) {
    const id = String(raw?.id ?? "");
    if (!ID_RE.test(id) || dancerIds.has(id)) {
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
    if (!ID_RE.test(id) || formationIds.has(id)) {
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
        x: round2(clampNumber(x, 0, stage.width, 0)),
        y: round2(clampNumber(y, 0, stage.depth, 0)),
      };
    }
    // 동선 휘기: 곡선 가운데 점이 직선 가운데에서 비켜 난 정도 (m)
    const curves = {};
    const rawCurves = raw?.curves && typeof raw.curves === "object" ? raw.curves : {};
    const maxBend = Math.max(stage.width, stage.depth);
    for (const dancerId of dancerIds) {
      const c = rawCurves[dancerId];
      if (!c) continue;
      const dx = Number(c.dx);
      const dy = Number(c.dy);
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) continue;
      curves[dancerId] = {
        dx: round2(clampNumber(dx, -maxBend, maxBend, 0)),
        dy: round2(clampNumber(dy, -maxBend, maxBend, 0)),
      };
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
    });
  }

  // 음악 박자: 범위 밖이면 박자 없음으로
  const rawBpm = Number(body?.bpm);
  const bpm =
    body?.bpm != null && Number.isFinite(rawBpm) && rawBpm >= LIMITS.bpmMin && rawBpm <= LIMITS.bpmMax
      ? Math.round(rawBpm * 100) / 100
      : null;
  const beatOffsetMs = Math.round(clampNumber(body?.beatOffsetMs, 0, LIMITS.beatOffsetMsMax, 0));

  return { ok: true, value: { title, stage, dancers, formations, bpm, beatOffsetMs } };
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
  cleanChoreographyPayload,
};
