import React, { useState } from "react";
import { IoClose } from "react-icons/io5";
import { OptionSheet } from "../ui/OptionTiles";
import { formationLabel, NOTE_MAX } from "../model/formationModel";
import { t } from "../model/i18n";

/** 한 대형의 메모 하나: 편집 권한자가 쓰고 고친다 (닫을 때 저장), 나머지는 읽기만 */
const FormationNote = ({ formation, index, canEdit, onSave, anchor = null, onClose }) => {
  const saved = formation.note ?? "";
  const [text, setText] = useState(saved);
  const close = () => {
    if (canEdit && text.trim() !== saved.trim()) onSave(text.trim());
    onClose();
  };

  return (
    <OptionSheet title={t("메모")} onClose={close} anchor={anchor}>
      <div className="fmMemo">
        <header className="fmMemo__head">
          <span className="fmMemo__num">{index + 1}</span>
          <strong className="fmMemo__title">{formationLabel(formation, index)}</strong>
          <button type="button" className="fmMemo__close" onClick={close} aria-label={t("닫기")}>
            <IoClose aria-hidden />
          </button>
        </header>

        {canEdit ? (
          <div className="fmNote">
            <textarea
              className="fmNote__input"
              value={text}
              maxLength={NOTE_MAX}
              rows={5}
              autoFocus
              placeholder={t("이 대형에서 기억할 것")}
              aria-label={t("메모")}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
            <div className="fmNote__foot">
              <span className="fmNote__count">
                {text.length} / {NOTE_MAX}
              </span>
              {text ? (
                <button type="button" className="fmNote__clear" onClick={() => setText("")}>
                  {t("지우기")}
                </button>
              ) : null}
              <button type="button" className="fmNote__done" onClick={close}>
                {t("완료")}
              </button>
            </div>
          </div>
        ) : saved ? (
          <p className="fmNote__text">{saved}</p>
        ) : (
          <p className="fmMemo__empty">{t("메모가 없어요")}</p>
        )}
      </div>
    </OptionSheet>
  );
};

export default FormationNote;
