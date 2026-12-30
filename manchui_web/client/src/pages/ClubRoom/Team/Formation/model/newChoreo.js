/**
 * 새 대형의 문서. 편집은 대형 웹에서 하고, 여기서는 만들어서 서버에 보내기만 한다.
 * 문서 모양은 서버 Choreography 와 같고, 값의 범위는 서버가 맞춘다 (server/utils/formation/payload.js).
 */
import { t } from "./i18n.js";

export const TITLE_MAX = 60;
const MAX_DANCERS = 60;
const NAME_MAX = 30;
const STAGE = { width: 10, depth: 8 };
const HOLD_MS = 4000;
const COLORS = ["#ff655c", "#ffa94d", "#ffd43b", "#8ce99a", "#38d9a9", "#66d9e8", "#74c0fc", "#9775fa", "#e599f7", "#f8f9fa"];

/** 대형 파일 (대형 웹 · 앱의 '파일로 내보내기') */
const FILE_TYPE = "manchui-formation";
const FILE_VERSION = 1;

function makeId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}
const round2 = (n) => Math.round(n * 100) / 100;

/** n 명을 무대 가운데에 줄 맞춰 세운 좌표 (한 줄 최대 6명, 1.5m 간격) */
function spreadPositions(count) {
  const perRow = Math.min(6, Math.max(1, count));
  const rows = Math.ceil(count / perRow);
  const gapX = Math.min(1.5, STAGE.width / (perRow + 1));
  const gapY = Math.min(1.5, STAGE.depth / (rows + 1));
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    return {
      x: round2(STAGE.width / 2 + ((i % perRow) - (inRow - 1) / 2) * gapX),
      y: round2(STAGE.depth / 2 + (row - (rows - 1) / 2) * gapY),
    };
  });
}

/** 새 안무: 넘겨준 사람들을 줄 세운 대형 하나로 시작 @param {{ name: string, memberId?: string }[]} people */
export function createInitialDoc(title, people = []) {
  const dancers = people.slice(0, MAX_DANCERS).map((person, i) => ({
    id: makeId("d"),
    name: String(person.name || t("인원 {n}", { n: i + 1 })).slice(0, NAME_MAX),
    color: COLORS[i % COLORS.length],
    memberId: person.memberId ?? null,
  }));
  const spots = spreadPositions(dancers.length);
  const positions = Object.fromEntries(dancers.map((d, i) => [d.id, spots[i]]));
  return { title, stage: { ...STAGE }, dancers, formations: [{ id: makeId("f"), name: "", holdMs: HOLD_MS, positions }] };
}

/** 가져온 파일 → 새 안무로 만들 문서. 음원 · 팀원 연결은 뺀다. 형식이 아니면 Error */
export function parseShareFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (data?.type !== FILE_TYPE || !Array.isArray(data.formations) || !Array.isArray(data.dancers)) {
    throw new Error(t("대형 파일이 아니에요."));
  }
  if (Number(data.version) > FILE_VERSION) throw new Error(t("더 새 버전에서 만든 파일이에요. 새로고침 후 다시 해 주세요."));
  const { stage, bpm, beatOffsetMs, tempoChanges, formations } = data;
  return {
    title: String(data.title || t("가져온 대형")),
    stage,
    bpm,
    beatOffsetMs,
    tempoChanges,
    formations,
    dancers: data.dancers.map((d, i) => ({
      id: String(d?.id),
      name: String(d?.name || t("댄서 {n}", { n: i + 1 })),
      color: d?.color,
      memberId: null,
    })),
  };
}
