import { useMemo, useState } from "react";
import useEvent from "../../../../../../hooks/useEvent";
import { scaleSpacing, setCurve, setPositions, splitCurve } from "../../model/formationModel";
import { dragDancers, nudgeDancers } from "../../model/moveDancers";
import { useDraft } from "./useDraft";

/**
 * 고른 사람들의 자리 고치기: 끌기 · 동선 휘기 · 간격 · 위치 복사 붙여넣기 · 화살표.
 * now: useStageNow 의 값 · editable: 무대를 고칠 수 있는 때 · onDragging: 끄는 중인지 알린다
 */
export function useDancerMoves({ history, now, snap, selection, editable, onDragging }) {
  const { doc, commit } = history;
  const { index } = now;
  const { ids } = selection;
  const draft = useDraft(history);
  const [clipboard, setClipboard] = useState(null); // { 사람 id: 자리 }

  const start = useEvent(() => {
    now.stopMotion();
    draft.begin();
    onDragging(true);
  });
  const end = useEvent(() => {
    onDragging(false);
    draft.end();
  });
  const move = useEvent((by, grabbedId, moved) =>
    draft.change((before) => dragDancers(before, index, moved, { ...by, grabbedId, snap })),
  );
  const drag = useMemo(() => ({ onStart: start, onMove: move, onEnd: end }), [start, move, end]);

  // 동선은 도착하는 대형에 담겨 있다. way: "prev" 앞 대형 → 지금 · "next" 지금 → 다음 대형
  const arrivalOf = (way) => (way === "next" ? index + 1 : index);
  const bend = useEvent((way, id, curve) => draft.change((before) => setCurve(before, arrivalOf(way), id, curve)));
  const straighten = useEvent((way, id) => commit(setCurve(doc, arrivalOf(way), id, null)));
  const split = useEvent((way, id) => commit(splitCurve(doc, arrivalOf(way), id)));
  const curve = useMemo(
    () => ({ onStart: start, onMove: bend, onEnd: end, onReset: straighten, onSplit: split }),
    [start, bend, end, straighten, split],
  );

  return {
    /** 무대(평면 · 3D)에 넘기는 사람 끌기 · 동선 휘기 */
    drag,
    curve,
    canPaste: Boolean(clipboard),
    copy: () => {
      const { positions } = doc.formations[index];
      const copied = Object.fromEntries([...ids].filter((id) => positions[id]).map((id) => [id, { ...positions[id] }]));
      if (Object.keys(copied).length > 0) setClipboard(copied);
    },
    /** 복사한 사람들을 이 대형에서도 같은 자리에 */
    paste: () => {
      if (!editable || !clipboard) return;
      const alive = doc.dancers.filter((d) => clipboard[d.id]).map((d) => d.id);
      if (alive.length === 0) return;
      now.animateNext();
      commit(setPositions(doc, index, Object.fromEntries(alive.map((id) => [id, clipboard[id]]))));
      selection.set(alive);
    },
    /** 프리셋에서 고른 자리로 */
    arrange: (chosen, positions) => {
      now.animateNext();
      commit(setPositions(doc, index, Object.fromEntries(chosen.filter((id) => positions[id]).map((id) => [id, positions[id]]))));
    },
    /** 간격 좁히기 · 넓히기 */
    changeSpacing: (factor) => {
      if (editable && ids.size >= 2) commit(scaleSpacing(doc, index, [...ids], factor));
    },
    nudge: (dx, dy) => {
      if (editable && ids.size > 0) commit(nudgeDancers(doc, index, [...ids], dx, dy));
    },
  };
}
