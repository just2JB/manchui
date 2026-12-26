import React from "react";
import usePopover from "../ui/usePopover";
import {
  IoChevronBack,
  IoChevronForward,
  IoRepeat,
  IoSpeedometerOutline,
  IoStopwatchOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { RATE_MAX, RATE_MIN, formatRate, formatTime } from "../model/formationModel";
import { t } from "../model/i18n";

/** 재생 줄 배속 버튼 한 번에 바뀌는 양 */
const RATE_QUICK_STEP = 0.05;

/*
 * 재생 줄 옆 빠른 버튼: 누르면 버튼 위에 말풍선이 뜬다.
 * 한 번에 하나만 열리고, 바깥을 누르면 닫힌다.
 * pill: 폰 세로 재생 모드의 무대 아래 줄에 놓는 모양 (인원 · 무대 설정과 같은 알약).
 */
const quickClass = (pill, on, loop = false) =>
  pill
    ? `fmActions__btn${on ? " fmActions__btn--on" : ""}${loop ? " fmActions__btn--loop" : ""}`
    : `fmPlayer__quick${loop ? " fmPlayer__quick--loop" : ""}${on ? " fmPlayer__quick--on" : ""}`;

/** 구간 반복: 시작 · 끝 찍기, 켜고 끄기, 지우기 */
export const LoopQuick = ({ loop, onLoopPoint, onLoopToggle, onLoopClear, pill = false }) => {
  const { open, setOpen, wrapRef } = usePopover();
  const ready = loop.start != null && loop.end != null;
  const on = loop.on && ready;
  return (
    <span className="fmLoopPop__wrap" ref={wrapRef}>
      <button
        type="button"
        className={quickClass(pill, on, true)}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={on ? t("구간 반복 (켜짐)") : t("구간 반복 (꺼짐)")}
        title={t("구간 반복")}
      >
        <IoRepeat aria-hidden />
        {pill ? t("구간 반복") : null}
      </button>
      {open ? (
        <span className="fmLoopPop" role="group" aria-label={t("구간 반복")}>
          <button type="button" className="fmLoopPop__btn" onClick={() => onLoopPoint("start")}>
            <small>{t("시작")}</small>
            {loop.start != null ? formatTime(loop.start) : "—"}
          </button>
          <button type="button" className="fmLoopPop__btn" onClick={() => onLoopPoint("end")}>
            <small>{t("끝")}</small>
            {loop.end != null ? formatTime(loop.end) : "—"}
          </button>
          <button
            type="button"
            className={`fmLoopPop__btn fmLoopPop__toggle${on ? " fmLoopPop__toggle--on" : ""}`}
            onClick={() => onLoopToggle(!loop.on)}
            disabled={!ready}
            aria-pressed={on}
          >
            {on ? t("켜짐") : t("꺼짐")}
          </button>
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={onLoopClear}
            disabled={loop.start == null && loop.end == null}
            aria-label={t("구간 지우기")}
            title={t("구간 지우기")}
          >
            <IoTrashOutline aria-hidden />
          </button>
        </span>
      ) : null}
    </span>
  );
};

/** 배속: 좌우 버튼으로 0.05씩. 가운데를 누르면 1배속 */
export const RateQuick = ({ rate, onRate, pill = false }) => {
  const { open, setOpen, wrapRef } = usePopover();
  return (
    <span className="fmLoopPop__wrap" ref={wrapRef}>
      <button
        type="button"
        className={quickClass(pill, rate !== 1)}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t("배속 {rate}", { rate: formatRate(rate) })}
        title={t("배속")}
      >
        {pill ? (
          <>
            <IoSpeedometerOutline aria-hidden /> {t("배속 {rate}", { rate: formatRate(rate) })}
          </>
        ) : (
          <span className="fmPlayer__quickText">{formatRate(rate)}</span>
        )}
      </button>
      {open ? (
        <span className="fmLoopPop" role="group" aria-label={t("배속")}>
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={() => onRate(Math.max(RATE_MIN, rate - RATE_QUICK_STEP))}
            disabled={rate <= RATE_MIN}
            aria-label={t("느리게")}
          >
            <IoChevronBack aria-hidden />
          </button>
          <button
            type="button"
            className="fmLoopPop__btn"
            onClick={() => onRate(1)}
            title={t("1배속으로")}
            aria-label={t("지금 {rate}, 눌러서 1배속", { rate: formatRate(rate) })}
          >
            {formatRate(rate)}
          </button>
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={() => onRate(Math.min(RATE_MAX, rate + RATE_QUICK_STEP))}
            disabled={rate >= RATE_MAX}
            aria-label={t("빠르게")}
          >
            <IoChevronForward aria-hidden />
          </button>
        </span>
      ) : null}
    </span>
  );
};

/** 시작 카운트: 누르면 설정 창. countIn: 지금 값 (model/countIn.js 의 shownCountIn) */
export const CountQuick = ({ countIn: { text, on }, onOpen, pill = false }) => (
  <button
    type="button"
    className={quickClass(pill, on)}
    onClick={onOpen}
    aria-label={t("시작 카운트 설정 ({text})", { text })}
    title={t("시작 카운트")}
  >
    <IoStopwatchOutline aria-hidden />
    {pill ? (on ? t("카운트 {text}", { text }) : t("시작 카운트")) : on ? <span className="fmPlayer__quickText">{text}</span> : null}
  </button>
);
