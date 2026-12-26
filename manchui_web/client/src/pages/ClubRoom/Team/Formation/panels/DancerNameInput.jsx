import React from "react";
import { NAME_MAX } from "../model/formationModel";
import { t } from "../model/i18n";

/** 이름 칸. 입력을 마칠 때(포커스 아웃 · Enter) 한 번만 기록에 남긴다. 비우면 원래 이름으로 */
const DancerNameInput = ({ dancer, onRename, disabled }) => {
  const commit = (event) => {
    const value = event.target.value.trim().slice(0, NAME_MAX);
    if (!value) {
      event.target.value = dancer.name;
      return;
    }
    if (value !== dancer.name) onRename(dancer.id, value);
  };
  return (
    <input
      // 되돌리기로 이름이 바뀌면 입력칸도 다시 채운다
      key={dancer.name}
      className="fmPanel__nameInput"
      defaultValue={dancer.name}
      maxLength={NAME_MAX}
      disabled={disabled}
      aria-label={t("{name} 이름", { name: dancer.name })}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.currentTarget.value = dancer.name;
          e.currentTarget.blur();
        }
      }}
    />
  );
};

export default DancerNameInput;
