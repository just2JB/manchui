/** 편집기 자동 저장의 판단 부분 (순수 함수) */

/**
 * 화면을 떠나기 전에 더 보낼 것이 있나.
 * 저장이 가는 중이면 그 뒤에 고친 것이 남았을 수 있어, 화면이 savedDoc 과 같아 보여도 끝까지 봐야 한다.
 */
export function hasUnsaved({ doc, canEdit, saveState, savedDoc, saving }) {
  if (!canEdit || !doc || saveState === "conflict") return false;
  return saving || doc !== savedDoc;
}

/**
 * 가는 중인 저장이 있으면 끝나길 기다렸다가 남은 변경을 보낸다. 모두 저장됐으면 true.
 * 앞 저장이 실패했으면 (다른 사람이 먼저 저장 · 연결 끊김) 이어서 보내지 않는다.
 * @param {() => Promise<boolean>|null} getRunning 가는 중인 저장
 * @param {() => Promise<boolean>} saveRest 남은 변경 저장
 */
export async function flushSaves(getRunning, saveRest) {
  for (let running = getRunning(); running; running = getRunning()) {
    if (!(await running)) return false;
  }
  return saveRest();
}
