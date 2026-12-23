import { totalDurationMs } from "../formationModel.js";

/** 사람이 이보다 많으면 카드에 동선을 그리지 않는다 (server/utils/choreographySummary.js 와 같은 값) */
const TRAIL_MAX = 10;

const round = (v) => Math.round(Number(v) * 100) / 100;
const spotOf = (p) => (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) ? { x: round(p.x), y: round(p.y) } : null);

/** 네모 하나로 그릴 수 없는 무대일 때만: 무대 아래 공간(앞 · 뒤 · 좌 · 우) · 돌출 무대 · 1m 가 아닌 격자 */
function shapeOf(stage) {
  const parts = ["front", "back", "left", "right", "thrust"].filter((part) => stage?.[part]);
  const extra = Object.fromEntries(parts.map((part) => [part, stage[part]]));
  if (stage?.grid && stage.grid !== 1) extra.grid = stage.grid;
  return Object.keys(extra).length ? { extra } : {};
}

/** 카드에 그릴 것: 무대 크기, 첫 대형의 점(위치 · 색), 다음 대형에서 설 자리(to). extra 는 열 때 무대를 제 모양으로 그리는 데 쓴다 */
function previewOf({ stage, dancers, formations }) {
  const [first, next] = formations;
  const dots = dancers
    .map((d) => {
      const at = spotOf(first?.positions?.[d.id]);
      return at && { ...at, c: d.color || null, to: spotOf(next?.positions?.[d.id]) };
    })
    .filter(Boolean);
  if (dots.length > TRAIL_MAX) for (const dot of dots) delete dot.to;
  return { w: Number(stage?.width) || 10, h: Number(stage?.depth) || 8, ...shapeOf(stage), dots };
}

/**
 * 대형 문서에서 목록에 보일 것만. 서버가 만드는 요약과 같아서, 저장한 뒤 목록을 다시 받지 않아도 된다
 */
export function summarize(doc) {
  return {
    title: doc.title,
    dancerCount: doc.dancers.length,
    formationCount: doc.formations.length,
    durationMs: totalDurationMs(doc),
    hasAudio: Boolean(doc.audioAssetId),
    preview: previewOf(doc),
  };
}
