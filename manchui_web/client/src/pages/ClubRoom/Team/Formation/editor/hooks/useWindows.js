import { useCallback, useMemo, useState } from "react";
import { anchorOf } from "../../model/placePanel";

/**
 * 편집기에 떠 있는 창 · 시트 · 메뉴. 이름마다 열 때 준 값을 갖고 있고, 값이 없으면 닫힌 것이다.
 * count 시작 카운트 · playback 재생 설정 · beat 박자 카운트 · note 메모 · share 내보내기 (편집 · 재생 모드가 같이 쓴다)
 * panel 인원 · 무대 · 백업 시트 · add 대형 추가 · preset 프리셋 · stageMenu · dancerMenu (편집 모드)
 */
export function useWindows() {
  const [shown, setShown] = useState({});
  const open = useCallback((name, value = {}) => setShown((now) => ({ ...now, [name]: value })), []);
  /** 누른 버튼 옆에 띄운다 (폰은 아래에서 올라오는 시트라 자리가 없다) */
  const openAt = useCallback((name, event, value) => open(name, { ...value, anchor: anchorOf(event) }), [open]);
  const close = useCallback(
    (...names) =>
      setShown((now) => {
        if (!names.some((name) => now[name])) return now;
        const left = { ...now };
        for (const name of names) delete left[name];
        return left;
      }),
    [],
  );
  return useMemo(() => ({ shown, open, openAt, close }), [shown, open, openAt, close]);
}
