import React, { useEffect, useState } from "react";
import { IoClose } from "react-icons/io5";
import FormationComments from "./FormationComments";
import { OptionSheet } from "./OptionTiles";
import { formationLabel, NOTE_MAX } from "./formationModel";

/** 한 대형의 메모 하나: 편집 권한자가 쓰고 고친다 (닫을 때 저장), 나머지는 읽기만. 댓글은 옆 탭에서 누구나 남긴다 */
const FormationNote = ({ formation, index, canEdit, comments, onSave, anchor = null, drop = false, onClose }) => {
  const saved = formation.note ?? "";
  const [text, setText] = useState(saved);
  const [draft, setDraft] = useState("");
  const count = comments.byFormation.get(formation.id)?.length ?? 0;
  // 메모가 없으면 볼 것이 있는 쪽부터
  const [tab, setTab] = useState(!saved && (count > 0 || !canEdit) ? "comments" : "note");
  const { reload } = comments;
  useEffect(() => {
    // 그사이 다른 사람이 남긴 것까지
    void reload();
  }, [reload]);
  const close = () => {
    if (canEdit && text.trim() !== saved.trim()) onSave(text.trim());
    onClose();
  };

  return (
    <OptionSheet title="메모 · 댓글" onClose={close} anchor={anchor} drop={drop}>
      <div className="fmMemo">
        <header className="fmMemo__head">
          <span className="fmMemo__num">{index + 1}</span>
          <strong className="fmMemo__title">{formationLabel(formation, index)}</strong>
          <button type="button" className="fmMemo__close" onClick={close} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </header>

        <div className="fmBeatModal__tabs fmMemo__tabs" role="tablist">
          {[
            { key: "note", label: "메모" },
            { key: "comments", label: "댓글", meta: count },
          ].map(({ key, label, meta }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`fmBeatModal__tab${tab === key ? " fmBeatModal__tab--on" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
              {meta ? <span className="fmBeatModal__tabMeta">{meta}</span> : null}
            </button>
          ))}
        </div>

        {tab === "comments" ? (
          <FormationComments comments={comments} formationId={formation.id} draft={draft} onDraft={setDraft} />
        ) : canEdit ? (
          <div className="fmNote">
            <textarea
              className="fmNote__input"
              value={text}
              maxLength={NOTE_MAX}
              rows={5}
              autoFocus
              placeholder="이 대형에서 기억할 것"
              aria-label="메모"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
            <div className="fmNote__foot">
              <span className="fmNote__count">
                {text.length} / {NOTE_MAX}
              </span>
              {text ? (
                <button type="button" className="fmNote__clear" onClick={() => setText("")}>
                  지우기
                </button>
              ) : null}
              <button type="button" className="fmNote__done" onClick={close}>
                완료
              </button>
            </div>
          </div>
        ) : saved ? (
          <p className="fmNote__text">{saved}</p>
        ) : (
          <p className="fmMemo__empty">메모가 없어요</p>
        )}
      </div>
    </OptionSheet>
  );
};

export default FormationNote;
