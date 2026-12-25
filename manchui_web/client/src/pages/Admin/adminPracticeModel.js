/** 연습실 배정 · 기록 화면이 함께 쓰는 계산 (React · 서버 요청 없이) */

export const UNSET_PLACE = "미확정";

export const isUnsetPlace = (place) => {
  const value = String(place ?? "").trim();
  return !value || value === UNSET_PLACE;
};

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 서버에 보낼 기간 ({ from, to }, 그날 포함): 날짜 모양인 쪽만.
 * 기간 입력칸을 비우면 그쪽은 끝이 없다 (예전처럼 비운 쪽은 거르지 않는다)
 */
export const periodParams = ({ from, to } = {}) => ({
  ...(DATE_KEY_RE.test(from ?? "") ? { from } : {}),
  ...(DATE_KEY_RE.test(to ?? "") ? { to } : {}),
});

/**
 * 일괄 저장 응답 → { matched: 서버가 찾은 연습 수, updated: 그중 값이 바뀐 수 }.
 * 예전 서버는 matchedCount 가 없다: 모르면 보낸 것을 다 찾았다고 본다 (지워졌다고 잘못 알리지 않게)
 */
export function savedCounts(data, sent) {
  const matched = Number.isFinite(data?.matchedCount) ? data.matchedCount : sent;
  const updated = Number.isFinite(data?.updatedCount) ? data.updatedCount : matched;
  return { matched, updated };
}

const goneNote = (sent, matched) => (sent > matched ? ` (지워진 연습 ${sent - matched}건 빠짐)` : "");

/** 연습실 저장 알림. 보낸 것보다 덜 찾았으면 그사이 지워진 연습이 있다 */
export function placeSavedMessage({ place, sent, matched, updated }) {
  if (matched === 0) return "그사이 지워진 연습이에요";
  if (isUnsetPlace(place)) {
    // 이미 미정이던 연습은 바뀐 수에 들지 않는다
    return `${updated > 0 ? `${updated}건을 미정으로 되돌렸어요` : "이미 미정이에요"}${goneNote(sent, matched)}`;
  }
  return `${String(place).trim()} · ${matched}건 배정했어요${goneNote(sent, matched)}`;
}

/** 금액 저장 알림: 모두 찾았으면 알리지 않는다 (빈 글자) */
export function costSavedMessage({ sent, matched }) {
  if (matched >= sent) return "";
  if (matched === 0) return "그사이 지워진 연습이에요";
  return `${matched}건 저장했어요${goneNote(sent, matched)}`;
}
