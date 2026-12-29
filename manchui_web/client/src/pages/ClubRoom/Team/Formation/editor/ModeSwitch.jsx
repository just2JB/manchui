import React from "react";
import { IoCreateOutline, IoPlay } from "react-icons/io5";
import { k, t } from "../model/i18n";

const MODES = [
  { key: "edit", label: k("편집"), icon: IoCreateOutline, spot: "to-edit" },
  { key: "play", label: k("재생"), icon: IoPlay, spot: "to-play" },
];

/** 폰 세로 위 막대: 편집 | 재생. 두 모드에서 같은 자리에 있어 같은 곳을 눌러 오간다 (좁은 폰은 글자 대신 아이콘) */
const ModeSwitch = ({ mode, onChange }) => (
  <div className="fmModeSwitch" role="group" aria-label={t("편집 · 재생 모드")}>
    {MODES.map(({ key, label, icon: Icon, spot }) => {
      const on = key === mode;
      return (
        <button
          key={key}
          type="button"
          className={`fmModeSwitch__btn${on ? " fmModeSwitch__btn--on" : ""}`}
          data-spot={on ? undefined : spot}
          aria-pressed={on}
          aria-label={t("{label} 모드", { label: t(label) })}
          onClick={() => {
            if (!on) onChange(key);
          }}
        >
          <Icon aria-hidden />
          <span>{t(label)}</span>
        </button>
      );
    })}
  </div>
);

export default ModeSwitch;
