import React, { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { IoArrowRedo, IoArrowUndo, IoPlayCircleOutline, IoTimeOutline } from "react-icons/io5";
import { TITLE_MAX } from "../model/formationModel";
import { EditorSeat } from "../../../../Formation/helper/HelperSeat";
import { BackButton, PlayBadge, ShareButton } from "./BarParts";
import ModeSwitch from "./ModeSwitch";
import SaveAction from "./SaveAction";
import { t } from "../model/i18n";

/** 대형 이름. 방금 만든 대형이면 골라 둬서 바로 이름을 쓸 수 있게 한다 */
const TitleInput = ({ title, onTitle }) => {
  const isNew = Boolean(useLocation().state?.isNew);
  const newRef = useRef(isNew);
  const inputRef = useRef(null);
  useLayoutEffect(() => {
    if (!newRef.current) return;
    newRef.current = false;
    inputRef.current.focus();
    inputRef.current.select();
  }, []);
  return (
    <input
      // 되돌리기 등으로 이름이 바뀌면 입력칸도 다시 채운다
      key={title}
      ref={inputRef}
      className="fmBar__title"
      data-spot="title"
      defaultValue={title}
      maxLength={TITLE_MAX}
      aria-label={t("대형 이름#문서")}
      onBlur={(e) => {
        const value = e.target.value.trim();
        if (!value) e.target.value = title;
        else if (value !== title) onTitle(value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
};

const HistoryButtons = ({ history, editMode }) => (
  <div className="fmBar__group">
    <button
      type="button"
      className="fmIconBtn"
      data-spot={editMode ? "undo" : undefined}
      onClick={history.undo}
      disabled={!history.canUndo || !editMode}
      aria-label={t("되돌리기")}
      title={t("되돌리기 (Ctrl+Z)")}
    >
      <IoArrowUndo aria-hidden />
    </button>
    <button
      type="button"
      className="fmIconBtn"
      onClick={history.redo}
      disabled={!history.canRedo || !editMode}
      aria-label={t("다시 하기")}
      title={t("다시 하기 (Ctrl+Shift+Z)")}
    >
      <IoArrowRedo aria-hidden />
    </button>
  </div>
);

/** 편집 화면의 위 막대 (폰 세로는 재생 모드도). save: useAutosave 의 값 · asleep: 재생하는 동안 도우미가 눈을 감는다 */
const EditorBar = ({ history, canEdit, editMode, tall, save, windows, asleep, onBack, onMode }) => {
  const { doc, commit } = history;
  return (
    <header className="fmBar">
      <BackButton onBack={onBack} />
      {editMode ? (
        <TitleInput title={doc.title} onTitle={(title) => commit({ ...doc, title })} />
      ) : (
        <h1 className="fmBar__title fmBar__title--static">{doc.title}</h1>
      )}
      {!canEdit ? (
        <PlayBadge />
      ) : tall ? (
        <ModeSwitch mode={editMode ? "edit" : "play"} onChange={onMode} />
      ) : (
        <button
          type="button"
          className="fmBtn fmBtn--small fmBar__mode"
          data-spot="to-play"
          onClick={() => onMode("play")}
          title={t("재생 모드로")}
        >
          <IoPlayCircleOutline aria-hidden /> {t("재생")}
        </button>
      )}
      <span className={`fmBar__status fmBar__status--${save.status}`} aria-live="polite" title={save.detail}>
        {save.label}
      </span>
      <SaveAction save={save} className="fmBar__saveAct" />
      {/* 폰 세로는 위 막대가 좁아 무대 아래 버튼 줄에 앉는다 (StageActions) */}
      {tall ? null : <EditorSeat asleep={asleep} />}
      {canEdit ? <HistoryButtons history={history} editMode={editMode} /> : null}
      <ShareButton windows={windows} />
      {canEdit ? (
        <button
          type="button"
          className="fmIconBtn fmCmtBtn"
          data-spot="backup"
          onClick={() => windows.open("panel", { name: "backups" })}
          aria-label={save.stuck ? t("백업 · 되돌리기 ({label})", { label: save.label }) : t("백업 · 되돌리기")}
          title={t("백업 · 되돌리기")}
        >
          <IoTimeOutline aria-hidden />
          {save.stuck ? <span className="fmCmtBtn__dot fmBar__saveDot" aria-hidden="true" /> : null}
        </button>
      ) : null}
    </header>
  );
};

export default EditorBar;
