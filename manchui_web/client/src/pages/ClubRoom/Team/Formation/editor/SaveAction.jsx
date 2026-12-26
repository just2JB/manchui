import React from "react";
import { k, t } from "../model/i18n";

const ACTIONS = {
  error: { label: k("다시 저장"), run: (save) => save.retry() },
  conflict: { label: k("최신본 불러오기"), run: (save) => save.reload() },
};

/** 저장이 막혔을 때만 나오는 버튼. save: useAutosave 의 값 */
const SaveAction = ({ save, className = "" }) => {
  const action = ACTIONS[save.status];
  if (!action) return null;
  return (
    <button
      type="button"
      className={`fmBtn fmBtn--small${className ? ` ${className}` : ""}`}
      onClick={() => void action.run(save)}
    >
      {t(action.label)}
    </button>
  );
};

export default SaveAction;
