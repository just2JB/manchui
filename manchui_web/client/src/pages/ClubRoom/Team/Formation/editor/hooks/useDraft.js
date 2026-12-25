import { useCallback, useMemo, useRef } from "react";
import useEvent from "../../../../../../hooks/useEvent";

/**
 * 끄는 동안의 편집. 그동안은 미리 보이기만 하고, 놓으면 시작 전 문서 한 칸만 되돌리기에 남는다.
 * begin → change((시작 전 문서) => 새 문서) 여러 번 → end
 */
export function useDraft({ doc, preview, finishPreview }) {
  const beforeRef = useRef(null);
  const begin = useEvent(() => {
    beforeRef.current = doc;
  });
  const change = useCallback(
    (make) => {
      if (beforeRef.current) preview(make(beforeRef.current));
    },
    [preview],
  );
  const end = useCallback(() => {
    const before = beforeRef.current;
    beforeRef.current = null;
    if (before) finishPreview(before);
  }, [finishPreview]);
  return useMemo(() => ({ begin, change, end }), [begin, change, end]);
}
