import React, { useEffect, useRef } from "react";
import { bounceJelly } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { ask, isKeyed, useHelper } from "./helper";
import { HELPER, useHelperSetting } from "./helperSettings";
import { useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import { rectOf } from "./spots";
import "./helper.css";

export const SEAT = 30;

/**
 * 젤리가 앉아 있는 자리. 누르면 물어보는 창이 열린다.
 * asleep: 재생하는 동안 눈을 감고 납작하게 엎드린다 · still: 물어볼 수 없는 자리 (연습 줄)
 * hints: 연습이 끝나면 여기라고 알려 주고, 먼저 말을 거는 자리 (편집기의 위 막대 · 동아리방) · setting: 켜고 끄는 설정 · looks: 고를 수 있는 모습
 */
const HelperSeat = ({ asleep = false, still = false, hints = false, setting = HELPER.on, looks, className = "" }) => {
  const on = useHelperSetting(setting)[0] === 1;
  const out = useHelper((now) => now.out);
  const hint = useHelper((now) => now.hint);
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
  if (!on && !still) return null;
  return (
    <span className={`fmSeat ${className}`.trim()} data-spot="seat">
      {hint && hints ? <span className="fmSeat__hint">{t("물어볼 때는 여기")}</span> : null}
      {nudge && hints ? (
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
        className={`fmSeat__body${asleep ? " fmSeat__body--asleep" : ""}${out ? " fmSeat__body--out" : ""}`}
        data-jelly="icon"
        disabled={still || out}
        onClick={(e) => ask(rectOf(e.currentTarget))}
        aria-label={t("도우미에게 물어보기")}
        aria-hidden={still || undefined}
        title={still ? undefined : t("도우미에게 물어보기")}
      >
        <JellyBody size={SEAT} color={ink} figure={figure} asleep={asleep} />
      </button>
    </span>
  );
};

/** 편집기의 자리. 연습하는 동안에는 안내 줄(PracticeBar)에 앉아 있다 */
export const EditorSeat = ({ asleep, className }) => {
  const practicing = useHelper((now) => now.practice != null);
  return practicing ? null : <HelperSeat hints asleep={asleep} className={className} />;
};

export default HelperSeat;
