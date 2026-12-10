import React, { useEffect, useState } from "react";
import { NOTE_MAX } from "./formationModel";

/** 대형 메모: 편집 중이면 바로 적고(벗어나면 저장), 아니면 적힌 메모만 보여 준다 */
const FormationNote = ({ formation, editable, onChange }) => {
  const id = formation?.id;
  const note = formation?.note ?? "";
  const [draft, setDraft] = useState(note);
  useEffect(() => setDraft(note), [id, note]);

  if (!formation) return null;
  if (!editable) {
    return <p className={`fmNote fmNote--read${note ? "" : " fmNote--empty"}`}>{note || "메모 없음"}</p>;
  }
  const save = () => {
    if (draft !== note) onChange(draft);
  };
  return (
    <textarea
      className="fmNote"
      value={draft}
      rows={Math.min(4, Math.max(1, draft.split("\n").length))}
      maxLength={NOTE_MAX}
      placeholder="메모"
      aria-label="대형 메모"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          setDraft(note);
          e.currentTarget.blur();
        }
      }}
    />
  );
};


export default FormationNote;
