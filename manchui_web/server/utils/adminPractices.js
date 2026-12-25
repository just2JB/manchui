const DB_ID_RE = /^[a-f0-9]{24}$/i;

/** 관리자 일괄 저장이 받는 연습 id: 모양이 맞는 것만, 같은 id 는 한 번 (찾은 건수와 견주게) */
function readPracticeIds(body) {
  const ids = Array.isArray(body?.practiceIds) ? body.practiceIds : [];
  return [...new Set(ids.map(String).filter((id) => DB_ID_RE.test(id)))];
}

/** updateMany 결과 → 찾은 수 · 실제로 바뀐 수 (드라이버 버전마다 이름이 다르다) */
function bulkCounts(result) {
  return {
    matchedCount: result?.matchedCount ?? result?.n ?? 0,
    updatedCount: result?.modifiedCount ?? result?.nModified ?? 0,
  };
}

module.exports = {
  readPracticeIds,
  bulkCounts,
};
