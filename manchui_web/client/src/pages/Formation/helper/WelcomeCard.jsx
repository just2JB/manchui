import React, { useRef } from "react";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { SERVICE_NAME } from "../shell/formationBrand";
import { sitFrom } from "./helper";
import { useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import { rectOf } from "./spots";
import "./helper.css";

/** 처음 왔을 때 연습을 권하는 카드. 건너뛰면 젤리는 위 줄의 제자리로 간다 */
const WelcomeCard = ({ busy, onStart, onSkip }) => {
  const { ink, figure } = useHelperLook();
  const bodyRef = useRef(null);
  const skip = () => {
    sitFrom(rectOf(bodyRef.current));
    onSkip();
  };
  return (
    <div className="fmWelcome">
      <span ref={bodyRef} className="fmWelcome__body">
        <JellyBody size={48} color={ink} figure={figure} />
      </span>
      <div className="fmWelcome__text">
        <p className="fmWelcome__title">{t("{app} 연습", { app: SERVICE_NAME })}</p>
        <p className="fmWelcome__sub">{t("옮기기 · 인원 추가 · 여러 명 고르기 · 재생")}</p>
      </div>
      <button type="button" className="fmWelcome__btn" data-jelly="chip" onClick={skip} disabled={busy}>
        {t("건너뛰기")}
      </button>
      <button type="button" className="fmWelcome__btn fmWelcome__btn--main" data-jelly="chip" onClick={onStart} disabled={busy}>
        {t("시작")}
      </button>
    </div>
  );
};

export default WelcomeCard;
