import { useManchuiModal } from "../../../../../../hooks/ManchuiModal";
import useEvent from "../../../../../../hooks/useEvent";
import {
  MAX_FORMATIONS,
  duplicateFormation,
  formationLabel,
  insertFormation,
  moveFormation,
  removeFormation,
  renameFormation,
  setFormationTiming,
} from "../../model/formationModel";
import { useDraft } from "./useDraft";
import { t } from "../../model/i18n";

/**
 * 대형 추가 · 지우기 · 순서 · 이름 · 머무는 시간. 바꾼 대형으로 재생 위치도 옮긴다.
 * goTo: useStageNow 의 것 · onDragging: 길이를 끌어 바꾸는 중인지 알린다
 */
export function useFormationEdits({ history, editMode, goTo, onDragging }) {
  const modal = useManchuiModal();
  const { doc, commit } = history;
  const { formations } = doc;
  const latest = useEvent(() => doc);
  const hold = useDraft(history);
  const full = formations.length >= MAX_FORMATIONS;

  const show = (next, index) => {
    commit(next);
    goTo(index, next);
  };

  /** name: 복제하기 전에 원래 대형에 붙일 이름 */
  const duplicate = useEvent((index, name) => {
    if (!editMode || full) return;
    show(duplicateFormation(name == null ? doc : renameFormation(doc, index, name), index), index + 1);
  });
  /** 프리셋에서 고른 자리로 맨 뒤에 새 대형 */
  const append = (positions) => {
    if (!editMode || full || doc.dancers.length === 0) return;
    const last = formations.length - 1;
    show(insertFormation(doc, last, positions, formations[last].holdMs), last + 1);
  };
  const remove = useEvent(async (index) => {
    if (!editMode || formations.length <= 1) return;
    const { id } = formations[index];
    if (!(await modal(t("{label}을(를) 지울까요?", { label: formationLabel(formations[index], index) }), "confirm"))) return;
    // 묻는 사이 문서가 바뀌었을 수 있다
    const now = latest();
    const at = now.formations.findIndex((f) => f.id === id);
    if (at >= 0 && now.formations.length > 1) show(removeFormation(now, at), Math.max(0, at - 1));
  });
  const reorder = useEvent((from, to) => {
    if (!editMode || to < 0 || to >= formations.length || from === to) return;
    show(moveFormation(doc, from, to), to);
  });
  const rename = useEvent((index, name) => commit(renameFormation(doc, index, name)));

  const startHold = useEvent(() => {
    hold.begin();
    onDragging(true);
  });
  const changeHold = useEvent((index, holdMs) =>
    hold.change((before) => setFormationTiming(before, index, { holdMs })),
  );
  const endHold = useEvent(() => {
    onDragging(false);
    hold.end();
  });

  return { full, duplicate, append, remove, reorder, rename, startHold, changeHold, endHold };
}
