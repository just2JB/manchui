/** 사람이 이보다 많으면 카드에 동선을 그리지 않는다 (server/utils/formation/summary.js 와 같은 값) */
const TRAIL_MAX = 10;

const round = (v) => Math.round(Number(v) * 100) / 100;
const spotOf = (p) => (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) ? { x: round(p.x), y: round(p.y) } : null);

/** 카드에 그릴 것: 무대 크기, 첫 대형의 점(위치 · 색), 다음 대형에서 설 자리(to) */
function previewOf({ stage, dancers, formations }) {
  const [first, next] = formations;
  const dots = dancers
    .map((d) => {
      const at = spotOf(first?.positions?.[d.id]);
      return at && { ...at, c: d.color || null, to: spotOf(next?.positions?.[d.id]) };
    })
    .filter(Boolean);
  if (dots.length > TRAIL_MAX) for (const dot of dots) delete dot.to;
  return { w: Number(stage?.width) || 10, h: Number(stage?.depth) || 8, dots };
}

/**
 * 대형 문서에서 목록에 보일 것만. 서버가 만드는 요약과 같아서, 저장한 뒤 목록을 다시 받지 않아도 된다
 */
export function summarize(doc) {
  const { formations } = doc;
  return {
    title: doc.title,
    dancerCount: doc.dancers.length,
    formationCount: formations.length,
    durationMs: formations.reduce((sum, one) => sum + Math.max(0, Number(one.holdMs) || 0), 0),
    hasAudio: Boolean(doc.audioAssetId),
    preview: previewOf(doc),
  };
}
