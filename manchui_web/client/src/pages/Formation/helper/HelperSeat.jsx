import React, { useEffect, useRef } from "react";
import { bounceJelly } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { ask, isKeyed, useHelper } from "./helper";
import { useHelperSetting } from "./helperSettings";
import { useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import { RIDER } from "./ringArt";
import { rectOf } from "./spots";
import "./helper.css";

/**
 * 젤리가 앉아 있는 자리. 누르면 물어보는 창이 열린다.
 * setting: 켜고 끄는 설정 · looks: 고를 수 있는 모습
 */
const HelperSeat = ({ setting, looks }) => {
  const on = useHelperSetting(setting)[0] === 1;
  const out = useHelper((now) => now.out);
  const nudge = useHelper((now) => now.nudge);
  const { ink, figure } = useHelperLook(looks);
  const buttonRef = useRef(null);
  const wasOut = useRef(out);
  useEffect(() => {
    if (wasOut.current && !out) {
      bounceJelly(buttonRef.current);
      // 키보드로 물어봤으면 보던 자리로 돌아온다
      if (isKeyed() && document.activeElement === document.body) buttonRef.current?.focus({ preventScroll: true });
    }
    wasOut.current = out;
  }, [out]);
  if (!on) return null;
  return (
    <span className="fmSeat" data-spot="seat">
      {nudge ? (
        nudge.go ? (
          <button type="button" className="fmSeat__hint fmSeat__hint--go" onClick={nudge.go}>
            {t(nudge.text)}
          </button>
        ) : (
          <span className="fmSeat__hint" role="status">
            {t(nudge.text)}
          </span>
        )
      ) : null}
      <button
        ref={buttonRef}
        type="button"
        className={`fmSeat__body${out ? " fmSeat__body--out" : ""}`}
        data-jelly="icon"
        disabled={out}
        onClick={(e) => ask(rectOf(e.currentTarget))}
        aria-label={t("도우미에게 물어보기")}
        title={t("도우미에게 물어보기")}
      >
        <JellyBody size={RIDER} color={ink} figure={figure} />
      </button>
    </span>
  );
};

export default HelperSeat;
