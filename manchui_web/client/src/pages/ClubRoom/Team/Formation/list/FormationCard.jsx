import React from "react";
import { IoEllipsisHorizontal, IoLinkOutline, IoPlay } from "react-icons/io5";
import StagePreview from "./StagePreview";
import { usePrefetchChoreo } from "./usePrefetch";
import { timeAgo } from "./timeAgo";
import { t } from "../model/i18n";

/** 1:05 처럼 */
function clock(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

/**
 * 대형 카드 하나: 큰 무대 그림 · 제목 · 재생 시간 · 인원/대형 수 (앱 StageCard 와 같다)
 * liProps: 꾹 누르기 · 우클릭 같은 li 이벤트, shared: 링크로 공유 중
 * spots: 도우미가 찾는 이름 (cardSpots.js)
 */
const FormationCard = ({ item, shared = false, onOpen, onPlay, onMenu, busy = false, liProps, spots }) => {
  const prefetch = usePrefetchChoreo(item._id);
  return (
    <li className="fmCard" aria-busy={busy} {...liProps}>
      <button
        type="button"
        className="fmCard__open"
        data-spot={spots?.open}
        data-jelly="card"
        onClick={onOpen}
        aria-label={t("{title} 열기", { title: item.title })}
        {...prefetch}
      >
        <StagePreview preview={item.preview} className="fmCard__stage" />
        <span className="fmCard__titleRow">
          <strong className="fmCard__title">{item.title}</strong>
          {shared ? <IoLinkOutline className="fmCard__shared" role="img" aria-label={t("링크 공유 중")} /> : null}
        </span>
      </button>
      <button
        type="button"
        className="fmCard__more"
        data-spot={spots?.more}
        data-jelly="icon"
        onClick={onMenu}
        disabled={busy}
        aria-haspopup="menu"
        aria-label={t("{title} 메뉴", { title: item.title })}
      >
        <IoEllipsisHorizontal aria-hidden />
      </button>
      <div className="fmCard__foot">
        <button
          type="button"
          className="fmCard__play"
          data-jelly="chip"
          onClick={onPlay}
          aria-label={t("{title} 재생", { title: item.title })}
          {...prefetch}
        >
          <IoPlay aria-hidden />
          {item.durationMs == null ? t("재생") : clock(item.durationMs)}
        </button>
        <span className="fmCard__meta">
          <span>{t("{n}명", { n: item.dancerCount })}</span>
          <span>· {t("대형 {n}#수", { n: item.formationCount })}</span>
          {item.updatedAt ? <span className="fmCard__when">· {timeAgo(item.updatedAt)}</span> : null}
        </span>
      </div>
    </li>
  );
};

/** 목록을 받는 동안 카드가 놓일 자리 */
export const CardSkeletons = ({ count = 4 }) => (
  <ul className="fmTab__grid" aria-busy="true" aria-label={t("목록을 받는 중")}>
    {Array.from({ length: count }, (_, i) => (
      <li key={i} className="fmCard fmCard--skeleton">
        <span className="fmCard__stage" />
        <span className="fmCard__bone" />
        <span className="fmCard__bone fmCard__bone--short" />
      </li>
    ))}
  </ul>
);

export default FormationCard;
