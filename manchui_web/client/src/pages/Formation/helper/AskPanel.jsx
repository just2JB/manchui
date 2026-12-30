import React, { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from "react";
import { IoArrowUp, IoPlay } from "react-icons/io5";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { bounceJelly } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { useBackdrop, useEscape } from "../../ClubRoom/Team/Formation/ui/useDismiss";
import Grow from "./Grow";
import { closeAsk, lead, showClip } from "./helper";
import { useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import { keepKeys } from "./keepKeys";
import { useNone, usePack, useSame } from "./pack";
import { RIDER } from "./ringArt";
import { LAND, WIDE } from "./screens";
import { useKeyboardInset } from "./useKeyboardInset";

const MAX_LENGTH = 40;
/** 한 번에 보일 기능의 수 */
const MAX_ROWS = 3;

/**
 * 도우미에게 물어보는 자리. 뒤를 어둡게 덮지 않고 입력칸 하나만 띄운다. 폰은 키보드 바로 위, 넓은 화면은 오른쪽 위.
 * 치는 대로 찾은 기능이 입력칸에 붙어 나오고, 누르면 그 버튼까지 데려간다. 뜻은 이 브라우저 안에서 찾는다.
 * 입력칸은 화면에 붙은 쪽 끝에 두어서, 찾은 것이 늘고 줄어도 움직이지 않는다
 */
const AskPanel = () => {
  const { find: findTopics, suggest, wide: wideAt = WIDE, looks, answers = {}, useWhyNot, useFit = useSame } = usePack();
  const whyNot = useWhyNot();
  const fit = useFit();
  const wide = useMediaQuery(wideAt);
  const land = useMediaQuery(LAND);
  const keyboard = useKeyboardInset();
  const [text, setText] = useState("");
  /** 찾기를 눌렀는데 아는 것이 없었다 */
  const [unknown, setUnknown] = useState(false);
  /** 고른 기능에 따로 만든 답(꾸러미의 answers)이 있으면 그것을 보인다 @type {[import("./pack").Topic | null, Function]} */
  const [picked, setPicked] = useState(null);
  // 글자가 먼저 보이고 찾은 것은 뒤따라 바뀐다
  const typed = useDeferredValue(text);
  const found = useMemo(() => suggest(typed, t, land ? 2 : MAX_ROWS), [typed, suggest, land]);
  const { ink, figure } = useHelperLook(looks);
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const bodyRef = useRef(null);

  useEscape(closeAsk, { top: true });
  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    bounceJelly(bodyRef.current);
  }, []);

  /** 따로 만든 답이 있는 기능을 골랐다. 누른 줄은 답으로 바뀌며 없어지므로 초점은 창이 받는다 */
  const pick = (topic) => {
    setText(t(topic.name));
    setPicked(topic);
    boxRef.current.focus({ preventScroll: true });
  };
  /** 하나로 정해지면 바로 데려가고, 여럿이면 첫째 줄로 가서 고르게 한다 */
  const find = (event) => {
    event.preventDefault();
    if (!text.trim() || picked) return;
    const [first, second] = suggest(text, t, 2);
    if (!first) {
      setUnknown(true);
      bounceJelly(bodyRef.current);
    } else if ((!second || findTopics(text, t).sure) && whyNot(first) == null) {
      if (answers[first.id]) pick(first);
      else lead(fit(first));
    } else (boxRef.current.querySelector(".fmFound__main:not(:disabled)") ?? boxRef.current).focus({ preventScroll: true });
  };

  const Answer = picked && answers[picked.id];
  return (
    <div className="fmHelper__cover" {...useBackdrop(closeAsk)}>
      <div
        ref={boxRef}
        className={`fmAsk${wide ? " fmAsk--wide" : ""}${land ? " fmAsk--land" : ""}`}
        style={!wide && keyboard ? { bottom: keyboard + 14, maxHeight: `calc(100% - ${keyboard + 28}px)` } : undefined}
        role="dialog"
        aria-modal="true"
        aria-label={t("도우미")}
        tabIndex={-1}
        onKeyDown={keepKeys}
      >
        <Grow>
          {Answer ? (
            <div className="fmAsk__answer">
              <Answer topic={picked} />
            </div>
          ) : found.length ? (
            <div key={found.map(({ id }) => id).join()} className="fmAsk__rows">
              {found.map((topic) => (
                <Found key={topic.id} topic={topic} onPick={answers[topic.id] ? () => pick(topic) : undefined} />
              ))}
              <Instead topics={found.filter(({ id }) => !answers[id])} all={found.length} />
            </div>
          ) : null}
          <div role="status">
            {unknown && !Answer && !found.length ? <p className="fmAsk__note fmAsk__note--alone">{t("아직 모르는 말이에요")}</p> : null}
          </div>
        </Grow>
        <form className="fmAsk__box" onSubmit={find}>
          <span ref={bodyRef} className="fmAsk__body" data-spot="ask">
            <JellyBody size={RIDER} color={ink} figure={figure} />
          </span>
          <input
            ref={inputRef}
            className="fmAsk__input"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setUnknown(false);
              setPicked(null);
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

/** 찾은 것이 모두 지금 할 수 없는 일이면, 그 아래에 대신 할 수 있는 것 @param {{ topics: import("./pack").Topic[], all: number }} props all: 찾은 것의 수 */
const Instead = ({ topics, all }) => {
  const { useWhyNot, useInstead = useNone } = usePack();
  const whyNot = useWhyNot();
  const insteadOf = useInstead();
  if (topics.length < all || topics.some((topic) => whyNot(topic) == null)) return null;
  const others = new Set(topics.map(insteadOf).filter(Boolean));
  return [...others].map((topic) => <Found key={topic.id} topic={topic} />);
};

/** 찾은 기능 하나: 이름과 하는 일. 누르면 그 버튼까지 데려간다. 헷갈리는 것에는 영상도. onPick: 데려가는 대신 할 일 */
export const Found = ({ topic, onPick }) => {
  const { useWhyNot, useFit = useSame } = usePack();
  const why = useWhyNot()(topic);
  const fit = useFit()(topic);
  return (
    <div className="fmFound">
      <button
        type="button"
        className="fmFound__main"
        data-jelly="wide"
        disabled={why != null}
        onClick={onPick ?? (() => lead(fit))}
        title={why || onPick ? undefined : t("위치 보기")}
      >
        <strong>{t(topic.name)}</strong>
        <span className="fmFound__say">{t(why ?? topic.say)}</span>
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
