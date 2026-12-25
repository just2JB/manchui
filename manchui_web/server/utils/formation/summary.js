/**
 * 목록에 보내는 대형 요약: 대형 전부 대신 개수 · 재생 시간과, 카드에 그릴 첫 대형의 점만.
 * 앱 · 웹의 옛 판도 이 답을 읽으므로 있던 항목은 빼지 않고 더하기만 한다.
 */

/** 사람이 이보다 많으면 카드에 동선을 그리지 않아, 다음 자리(to)도 보내지 않는다 */
const TRAIL_MAX = 10;

const positionsAt = (index) => ({
  $let: { vars: { f: { $arrayElemAt: ["$formations", index] } }, in: { $ifNull: ["$$f.positions", null] } },
});

const SUMMARY_PROJECT = {
  title: 1,
  teamId: 1,
  ownerId: 1,
  shareKey: 1,
  updatedAt: 1,
  updatedBy: 1,
  createdBy: 1,
  stage: 1,
  audioAssetId: 1,
  dancers: { $map: { input: { $ifNull: ["$dancers", []] }, as: "d", in: { id: "$$d.id", color: "$$d.color" } } },
  formationCount: { $size: { $ifNull: ["$formations", []] } },
  durationMs: { $sum: "$formations.holdMs" },
  first: positionsAt(0),
  next: positionsAt(1),
};

const round = (v) => Math.round(Number(v) * 100) / 100;
const spotOf = (p) => (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) ? { x: round(p.x), y: round(p.y) } : null);

/** 네모 하나로 그릴 수 없는 무대일 때만: 무대 아래 공간(앞 · 뒤 · 좌 · 우) · 돌출 무대 · 1m 가 아닌 격자 */
function shapeOf(stage) {
  const parts = ["front", "back", "left", "right", "thrust"].filter((part) => stage?.[part]);
  const extra = Object.fromEntries(parts.map((part) => [part, stage[part]]));
  if (stage?.grid && stage.grid !== 1) extra.grid = stage.grid;
  return Object.keys(extra).length ? { extra } : {};
}

/** 카드 미리보기: 무대 크기, 첫 대형의 점(위치 · 색), 다음 대형에서 설 자리(to). extra 는 열 때 무대를 제 모양으로 그리는 데 쓴다 */
function previewOf(doc) {
  const w = Number(doc.stage?.width) || 10;
  const h = Number(doc.stage?.depth) || 8;
  const dots = (doc.dancers || [])
    .map((d) => {
      const at = spotOf(doc.first?.[d.id]);
      return at && { ...at, c: d.color || null, to: spotOf(doc.next?.[d.id]) };
    })
    .filter(Boolean);
  if (dots.length > TRAIL_MAX) for (const dot of dots) delete dot.to;
  return { w, h, ...shapeOf(doc.stage), dots };
}

/** doc: SUMMARY_PROJECT 로 뽑은 것. names: 사람 id → 이름 */
function serializeSummary(doc, names) {
  return {
    _id: String(doc._id),
    title: doc.title,
    dancerCount: doc.dancers?.length ?? 0,
    formationCount: doc.formationCount ?? 0,
    durationMs: Math.max(0, Number(doc.durationMs) || 0),
    hasAudio: Boolean(doc.audioAssetId),
    updatedAt: doc.updatedAt,
    updatedByName: names.get(String(doc.updatedBy ?? doc.createdBy)) || "",
    preview: previewOf(doc),
  };
}

module.exports = { SUMMARY_PROJECT, TRAIL_MAX, previewOf, serializeSummary };
