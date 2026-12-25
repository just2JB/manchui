import { useCallback, useMemo, useState } from "react";

const NOBODY = new Set();

/** 고른 사람들. adding: 다중 선택을 켰는지 (누를 때마다 더하고 뺀다) */
export function useSelection(dancers) {
  const [picked, setPicked] = useState(NOBODY);
  const [adding, setAdding] = useState(false);

  // 되돌리기로 사라진 사람은 뺀다
  const ids = useMemo(() => {
    const alive = new Set(dancers.map((d) => d.id));
    const left = [...picked].filter((id) => alive.has(id));
    return left.length === picked.size ? picked : new Set(left);
  }, [dancers, picked]);

  const set = useCallback((list) => setPicked(new Set(list)), []);
  const clear = useCallback(() => setPicked(NOBODY), []);
  /** 한 사람 누르기 (id 가 없으면 빈 곳). additive: Shift · Ctrl 을 누른 채 */
  const pick = useCallback(
    (id, additive = false) => {
      const more = additive || adding;
      if (!id) {
        if (!more) setPicked(NOBODY);
        return;
      }
      setPicked((prev) => {
        if (!more) return new Set([id]);
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      });
    },
    [adding],
  );
  const toggleAdding = useCallback(() => setAdding((on) => !on), []);

  return { ids, set, clear, pick, adding, toggleAdding };
}
