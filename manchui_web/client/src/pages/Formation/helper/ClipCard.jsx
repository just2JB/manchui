import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IoChevronBack, IoChevronForward, IoClose } from "react-icons/io5";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { popDialog } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { useBackdrop, useEscape } from "../../ClubRoom/Team/Formation/ui/useDismiss";
import { clipBit } from "./clipSeen";
import ClipView from "./ClipView";
import { closeClip, lead, showClip, useHelper, whyNot } from "./helper";
import { CLIPS, CLIP_IDS } from "./helperClips";
import { useHelperLook } from "./helperLook";
import { HELPER, helperSetting, setHelperSetting } from "./helperSettings";
import { TOPICS } from "./helperTopics";
import JellyBody from "./JellyBody";
import { keepKeys } from "./keepKeys";
import { LAND, WIDE } from "./screens";

/** 영상의 동작을 직접 해 볼 자리 (helperTopics 의 id) */
const TRY = { select: "area", pose: "pose", curve: "curve", card: "card", loop: "loop" };

/** 사용법 영상을 보이는 창. all: 도움말에서 열어 다섯 가지를 넘겨 본다 */
const ClipCard = ({ id, all }) => {
  const wide = useMediaQuery(WIDE);
  const land = useMediaQuery(LAND);
  useEscape(closeClip, { top: true });
  useEffect(() => setHelperSetting(HELPER.clips, helperSetting(HELPER.clips) | clipBit(id)), [id]);
  // 닫으면 누르던 버튼으로 돌아간다
  const cardRef = useRef(null);
  useLayoutEffect(() => {
    const before = document.activeElement;
    popDialog(cardRef.current);
    cardRef.current.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  // 다음 영상으로 넘기면 누른 버튼이 새로 그려진다
  useLayoutEffect(() => {
    if (!cardRef.current.contains(document.activeElement)) cardRef.current.focus({ preventScroll: true });
  }, [id]);
  return (
    <div className="fmHelper__cover fmHelper__cover--dim" {...useBackdrop(closeClip)}>
      <div
        ref={cardRef}
        className={`fmClip${wide ? " fmClip--wide" : ""}${land ? " fmClip--land" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={t(CLIPS[id].title)}
        tabIndex={-1}
        onKeyDown={keepKeys}
      >
        <Body key={id} id={id} all={all} />
      </div>
    </div>
  );
};

const Body = ({ id, all }) => {
  const clip = CLIPS[id];
  const { ink, figure } = useHelperLook();
  const practicing = useHelper((state) => state.practice != null);
  const [jump, setJump] = useState({ step: 0, no: 0 });
  const [now, setNow] = useState(0);
  const topic = TOPICS.find((one) => one.id === TRY[id]);
  const at = CLIP_IDS.indexOf(id);
  const turn = (by) => showClip(CLIP_IDS[(at + by + CLIP_IDS.length) % CLIP_IDS.length], true);
  return (
    <>
      <div className="fmClip__head">
        <JellyBody size={26} color={ink} figure={figure} />
        <h2 className="fmClip__title">{t(clip.title)}</h2>
        <button type="button" className="fmClip__close" data-jelly="icon" onClick={closeClip} aria-label={t("닫기")}>
          <IoClose aria-hidden />
        </button>
      </div>
      <div className="fmClip__art">
        <ClipView clip={clip} jump={jump} onStep={setNow} />
      </div>
      <ol className="fmClip__steps">
        {clip.steps.map(({ text }, i) => (
          <li key={t(text)}>
            <button
              type="button"
              className={`fmClip__step${i === now ? " fmClip__step--on" : ""}`}
              onClick={() => setJump(({ no }) => ({ step: i, no: no + 1 }))}
              aria-current={i === now ? "step" : undefined}
            >
              <span className="fmClip__no">{i + 1}</span>
              <span>{t(text)}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="fmClip__foot">
        {all ? (
          <>
            <button type="button" className="fmClip__turn" data-jelly="icon" onClick={() => turn(-1)} aria-label={t("이전 영상")}>
              <IoChevronBack aria-hidden />
            </button>
            <span className="fmClip__count">
              {at + 1} / {CLIP_IDS.length}
            </span>
            <button type="button" className="fmClip__turn" data-jelly="icon" onClick={() => turn(1)} aria-label={t("다음 영상")}>
              <IoChevronForward aria-hidden />
            </button>
          </>
        ) : null}
        {topic && !whyNot(topic) ? (
          <button type="button" className="fmClip__try" data-jelly="chip" onClick={() => (practicing ? closeClip() : lead(topic))}>
            {t("직접 해 보기")}
          </button>
        ) : null}
      </div>
    </>
  );
};

export default ClipCard;
