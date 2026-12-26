import { useMemo, useState } from "react";
import useEvent from "../../../../../../hooks/useEvent";
import { setPose, sharedPose } from "../../model/formationModel";
import { useDraft } from "./useDraft";
import { t } from "../../model/i18n";

const keyOf = (ids) => [...ids].sort().join(",");

/**
 * 3D 설정: 고른 사람들 둘레 원을 돌려 방향(45° 단위), 작은 창에서 몸 높이.
 * 3D 보기에서는 고르기만 하면 뜨고, 평면 무대에서는 댄서 메뉴의 "3D 설정"으로 연다 (고른 사람이 바뀌면 닫힌다).
 * ready: 자세를 고칠 수 있는 때
 */
export function usePose({ history, index, selection, view3d, ready }) {
  const { doc, commit } = history;
  const draft = useDraft(history);
  const [openedFor, setOpenedFor] = useState(null); // 평면 무대에서 연 사람들 (keyOf)
  const ids = useMemo(() => [...selection.ids], [selection.ids]);
  const on = ready && ids.length > 0 && (view3d || openedFor === keyOf(ids));
  const { facing, level } = sharedPose(doc.formations[index].positions, ids);

  const rotate = useEvent((deg, phase) => {
    if (phase === "start") draft.begin();
    else if (phase === "end") draft.end();
    else draft.change((before) => setPose(before, index, ids, { facing: deg }));
  });
  const ring = useMemo(() => ({ ids, facing, onRotate: rotate }), [ids, facing, rotate]);

  return {
    on,
    /** 무대 위 방향 원 (stage/FacingRing.jsx) */
    ring: on ? ring : null,
    title: ids.length === 1 ? doc.dancers.find((d) => d.id === ids[0])?.name : t("{n}명", { n: ids.length }),
    level,
    changeLevel: (next) => commit(setPose(doc, index, ids, { level: next })),
    open: (list) => {
      selection.set(list);
      setOpenedFor(keyOf(list));
    },
    close: () => {
      setOpenedFor(null);
      if (view3d) selection.clear();
    },
  };
}
