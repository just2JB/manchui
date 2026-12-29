import React, { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { IoArrowUp, IoPlay } from "react-icons/io5";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { useBackdrop, useEscape } from "../../ClubRoom/Team/Formation/ui/useDismiss";
import { closeAsk, lead, pathFrom, reaim, ripple, showClip, whyNot } from "./helper";
import { useHelperLook } from "./helperLook";
import { SPOTS, TOPICS, findTopics, suggestTopics } from "./helperTopics";
import { keepKeys } from "./keepKeys";
import { LAND, WIDE } from "./screens";
import { useKeyboardInset } from "./useKeyboardInset";

/** 아직 치지 않았을 때 보일 것 */
const TIPS = ["music", "people", "spacing", "pose", "volume", "rate"].flatMap((id) => TOPICS.filter((one) => one.id === id));
const MAX_LENGTH = 40;

/** 젤리에게 물어보는 창. 치는 대로 위의 제안이 바뀐다. 폰은 키보드 바로 위, 넓은 화면은 오른쪽 위. 뜻은 이 브라우저 안에서 찾는다 */
const AskPanel = () => {
  const wide = useMediaQuery(WIDE);
  const land = useMediaQuery(LAND);
  const keyboard = useKeyboardInset();
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState(null); // { sure, topics }
  // 글자가 먼저 보이고 제안은 뒤따라 바뀐다
  const typed = useDeferredValue(text);
  const chips = useMemo(() => {
    const near = suggestTopics(typed, t, 5);
    return near.length ? near : TIPS;
  }, [typed]);
  const { figure } = useHelperLook();
  const inputRef = useRef(null);
  const boxRef = useRef(null);

  useEscape(closeAsk, { top: true });
  useLayoutEffect(() => inputRef.current?.focus({ preventScroll: true }), []);
  // 답이 나오거나 키보드가 올라오면 입력칸이 움직인다
  useEffect(reaim, [keyboard, answer, wide, land]);

  const show = (next) => {
    setAnswer(next);
    ripple();
    // 누른 제안은 답으로 바뀌며 없어지고, 폰 가로에서는 키보드 위에 답이 다 들어가지 않는다. 초점이 창 밖으로 나가지 않게 창이 받는다
    if (land || document.activeElement !== inputRef.current) boxRef.current.focus({ preventScroll: true });
  };
  const find = (event) => {
    event.preventDefault();
    if (text.trim()) show(findTopics(text, t));
  };
  /** 제안을 골랐다: 그 기능 하나를 보인다 */
  const pick = (topic) => {
    setText(t(topic.name));
    show({ sure: true, topics: [topic] });
  };

  const none = answer != null && answer.topics.length === 0;
  return (
    <div className="fmHelper__cover" {...useBackdrop(closeAsk)}>
      <div
        ref={boxRef}
        className={`fmAsk${wide ? " fmAsk--wide" : ""}${land ? " fmAsk--land" : ""}`}
        style={!wide && keyboard ? { bottom: keyboard + 10 } : undefined}
        role="dialog"
        aria-modal="true"
        aria-label={t("도우미")}
        tabIndex={-1}
        onKeyDown={keepKeys}
      >
        {none ? <p className="fmAsk__note">{t("아직 모르는 말이에요")}</p> : null}
        {answer && !none ? (
          <div className="fmAsk__answers">
            {answer.sure ? null : <p className="fmAsk__note">{t("혹시 이거예요?")}</p>}
            {answer.topics.map((topic) => (
              <Found key={topic.id} topic={topic} />
            ))}
          </div>
        ) : (
          // 줄 수가 바뀌어도 입력칸이 움직이지 않게 높이를 정해 둔다
          <div className="fmAsk__tips">
            {chips.map((topic) => (
              <button key={topic.id} type="button" className="fmAsk__tip" data-jelly="chip" onClick={() => pick(topic)}>
                {t(topic.name)}
              </button>
            ))}
          </div>
        )}
        <form className={`fmAsk__box${figure === "pudding" ? "" : " fmAsk__box--tall"}`} data-spot="ask" onSubmit={find}>
          <input
            ref={inputRef}
            className="fmAsk__input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setAnswer(null);
            }}
            placeholder={t("무엇을 찾고 있어요?")}
            aria-label={t("무엇을 찾고 있어요?")}
            maxLength={MAX_LENGTH}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <button type="submit" className="fmAsk__send" data-jelly="icon" disabled={!text.trim()} aria-label={t("찾기")}>
            <IoArrowUp aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
};

/** 찾은 기능 하나: 이름 · 하는 일 · 거기까지 가는 길. 헷갈리는 것에는 영상도 */
const Found = ({ topic }) => {
  const steps = pathFrom(topic).map((spot) => t(SPOTS[spot]));
  const why = whyNot(topic);
  return (
    <div className="fmFound">
      <button type="button" className="fmFound__main" data-jelly="wide" disabled={why != null} onClick={() => lead(topic)}>
        <span className="fmFound__what">
          <strong>{t(topic.name)}</strong>
          <span className="fmFound__say">{t(topic.say)}</span>
          <span className="fmFound__path">{why ? t(why) : steps.join(" › ")}</span>
        </span>
        {why ? null : <span className="fmFound__show">{t("위치 보기")}</span>}
      </button>
      {topic.clip ? (
        <button type="button" className="fmFound__clip" data-jelly="icon" onClick={() => showClip(topic.clip)} aria-label={t("사용법 영상")} title={t("사용법 영상")}>
          <IoPlay aria-hidden />
        </button>
      ) : null}
    </div>
  );
};

export default AskPanel;
