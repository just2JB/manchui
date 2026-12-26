import React from "react";
import { IoChatbubbleOutline, IoPeopleOutline, IoResizeOutline } from "react-icons/io5";
import { CountQuick, LoopQuick, RateQuick } from "../playback/QuickControls";
import { t } from "../model/i18n";

/**
 * 무대 아래 버튼 줄. 편집 모드는 인원 · 무대 설정, 재생 모드는 배속 · 구간 반복 · 시작 카운트.
 * 폰 세로는 두 줄: 윗줄(메모 · 줌)은 두 모드가 같고 아랫줄만 바뀐다 (20-memo-mobile.css)
 * zoomRef: 확대 · 축소 버튼을 옮겨 그릴 칸 (폰)
 */
const StageActions = ({ dancerCount, canEdit, editMode, now, settings, windows, zoomRef }) => (
  <div className="fmActions">
    {editMode ? (
      <>
        <button
          type="button"
          className="fmActions__btn"
          onClick={() => windows.open("panel", { name: "dancers" })}
          title={t("인원 추가 · 이름 · 색")}
        >
          <IoPeopleOutline aria-hidden /> {t("인원 {n}", { n: dancerCount })}
        </button>
        <button type="button" className="fmActions__btn" onClick={() => windows.open("panel", { name: "stage" })}>
          <IoResizeOutline aria-hidden /> {t("무대 설정")}
        </button>
      </>
    ) : (
      <>
        <RateQuick pill {...settings} />
        <LoopQuick pill {...settings} />
        <CountQuick pill countIn={settings.countIn} onOpen={(e) => windows.openAt("count", e)} />
      </>
    )}
    {canEdit || now.note ? (
      <button
        type="button"
        className="fmActions__btn fmCmtBtn fmActions__memo"
        onClick={(e) => windows.openAt("note", e, { id: now.formation.id })}
        aria-label={now.note ? t("메모 있음") : t("메모")}
      >
        <IoChatbubbleOutline aria-hidden /> {t("메모")}
        {now.note ? <span className="fmCmtBtn__dot" aria-hidden="true" /> : null}
      </button>
    ) : null}
    <span className="fmActions__break" aria-hidden="true" />
    <div className="fmActions__zoom" ref={zoomRef} />
  </div>
);

export default StageActions;
