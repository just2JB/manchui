import { useManchuiModal } from "../../../../../../hooks/ManchuiModal";
import useEvent from "../../../../../../hooks/useEvent";
import { getMemberDisplayName } from "../../../teamUtils";
import { addDancers, removeDancers, updateDancers } from "../../model/formationModel";

/** 인원 추가 · 빼기 · 이름 · 색 */
export function useDancerEdits({ history, editMode, selection }) {
  const modal = useManchuiModal();
  const { doc, commit } = history;
  const latest = useEvent(() => doc);

  /** 넣은 사람들을 골라 둔다 */
  const add = (people) => {
    const { doc: next, addedIds } = addDancers(doc, people);
    if (addedIds.length === 0) return;
    commit(next);
    selection.set(addedIds);
  };

  return {
    addMembers: (members) => add(members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }))),
    addGuest: () => {
      const guests = doc.dancers.filter((d) => !d.memberId).length;
      add([{ name: `댄서 ${guests + 1}`, memberId: null }]);
    },
    rename: (id, name) => commit(updateDancers(doc, [id], { name })),
    recolor: (ids, color) => commit(updateDancers(doc, ids, { color })),
    remove: async (ids) => {
      if (!editMode || ids.length === 0) return;
      const names = doc.dancers.filter((d) => ids.includes(d.id)).map((d) => d.name);
      const who = names.length === 1 ? `${names[0]}님을` : `${names.length}명을`;
      if (!(await modal(`${who} 인원에서 뺄까요?\n모든 대형에서 빠져요.`, "confirm"))) return;
      commit(removeDancers(latest(), ids));
      selection.clear();
    },
  };
}
