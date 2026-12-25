import { useState } from "react";
import useEvent from "../../../../../../hooks/useEvent";
import { MARK_COLORS, MARK_MAX, addMark, removeMark, snapPoint, updateMark } from "../../model/formationModel";
import { useDraft } from "./useDraft";

/** 무대 마킹 · 사물 편집: 빈 곳을 눌러 놓기, 끌어서 옮기기, 눌러서 고르기 */
export function useMarks({ history, editMode, snap, view3d }) {
  const { doc, commit } = history;
  const [on, setOn] = useState(false);
  const [tool, setTool] = useState({ shape: "t", color: MARK_COLORS[0] });
  const [selectedId, select] = useState(null);
  const draft = useDraft(history);

  const active = editMode && on;
  const marks = doc.stage.marks ?? [];
  const selected = active ? (marks.find((m) => m.id === selectedId) ?? null) : null;

  const start = () => {
    select(null);
    setOn(true);
  };
  const stop = () => {
    select(null);
    setOn(false);
  };
  // 마킹은 평면 무대에서 한다: 3D 로 바꾸면 끝낸다
  if (on && view3d) stop();

  const onGrid = (point, stage) => (snap ? snapPoint(point, stage) : { x: point.x, y: point.y });
  const place = (point) => commit(addMark(doc, onGrid(point, doc.stage), tool.shape, tool.color).doc);
  const edit = (part) => {
    if (selected) commit(updateMark(doc, selected.id, part));
  };
  /** 편집 중 빈 곳 누르기. 고른 것이 있으면 먼저 고르기만 푼다 */
  const press = useEvent((point) => {
    if (selected) select(null);
    else place(point);
  });
  const move = useEvent((id, point, phase) => {
    if (phase === "start") draft.begin();
    else if (phase === "end") draft.end();
    else draft.change((before) => updateMark(before, id, onGrid(point, before.stage)));
  });

  return {
    /** 마킹 편집 중 */
    on: active,
    tool,
    selected,
    count: marks.length,
    full: marks.length >= MARK_MAX,
    start,
    stop,
    select,
    place,
    press,
    move,
    /** 고른 것을 고친다 */
    edit,
    rotate: (by) => edit({ rot: (selected?.rot || 0) + by }),
    nudge: (dx, dy) => edit({ x: selected?.x + dx, y: selected?.y + dy }),
    /** 모양 · 색: 고른 것에 바로 바뀌고, 다음에 놓을 것에도 쓴다 */
    changeTool: (part) => {
      setTool((now) => ({ ...now, ...part }));
      edit(part);
    },
    remove: () => {
      if (!selected) return;
      commit(removeMark(doc, selected.id));
      select(null);
    },
  };
}
