import React from "react";
import { IoPlay } from "react-icons/io5";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { showClip } from "./helper";
import HelperSeat from "./HelperSeat";

/** 연습하는 동안 무대 위 도구 줄 자리에 놓는 안내 줄. 도구 줄과 높이가 같아 무대가 움직이지 않는다 */
const PracticeBar = ({ practice, asleep }) => {
  const { text, note, clip, done, count, ended, finish } = practice;
  return (
    <div className="fmPractice">
      <HelperSeat still asleep={asleep} />
      <p className="fmPractice__words" aria-live="polite">
        <strong>{t(text)}</strong>
        {note ? <span>{t(note)}</span> : null}
      </p>
      {clip ? (
        <button type="button" className="fmPractice__clip" onClick={() => showClip(clip)} aria-label={t("사용법 영상")} title={t("사용법 영상")}>
          <IoPlay aria-hidden />
        </button>
      ) : null}
      <button type="button" className={`fmPractice__btn${ended ? " fmPractice__btn--main" : ""}`} onClick={finish}>
        {ended ? t("이어서 만들기") : t("건너뛰기")}
      </button>
      <span className="fmPractice__dots" role="img" aria-label={`${done} / ${count}`}>
        {Array.from({ length: count }, (_, i) => (
          <i key={i} className={i < done ? "is-past" : i === done ? "is-now" : undefined} />
        ))}
      </span>
    </div>
  );
};

export default PracticeBar;
