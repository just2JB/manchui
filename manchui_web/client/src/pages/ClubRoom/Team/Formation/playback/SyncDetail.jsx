import React, { useRef } from "react";
import { IoAdd, IoRefreshOutline, IoRemove } from "react-icons/io5";
import { SYNC_MAX_MS, SYNC_STEP_MS, syncText } from "../model/soundSync";
import { t } from "../model/i18n";

/** 끌 때 0 에 이만큼 가까우면 0 에 붙는다 (ms) */
const STICKY_MS = 20;

/**
 * 소리 싱크: 음악과 박 소리를 한꺼번에 앞당기거나 늦춘다 (블루투스 이어폰처럼 화면과 어긋나 들릴 때).
 * 재생하면서도 바꿀 수 있다. ms: + 면 앞당긴 것
 */
const SyncDetail = ({ ms, onChange }) => {
  const dragging = useRef(false);
  const drop = () => {
    dragging.current = false;
  };
  const move = (event) => {
    const next = Number(event.target.value);
    onChange(dragging.current && Math.abs(next) < STICKY_MS ? 0 : next);
  };
  return (
    <div className="fmOptDetail">
      <div className="fmOptDetail__head fmSync__head">
        <span>{t("소리 싱크")}</span>
        <span className="fmSync__now">
          <strong>{syncText(ms)}</strong>
          {ms ? (
            <button type="button" className="fmIconBtn" onClick={() => onChange(0)} aria-label={t("소리 싱크 0초로")} title={t("0초로")}>
              <IoRefreshOutline aria-hidden />
            </button>
          ) : null}
        </span>
      </div>
      <div className="fmRate">
        <button
          type="button"
          className="fmIconBtn"
          onClick={() => onChange(ms - SYNC_STEP_MS)}
          disabled={ms <= -SYNC_MAX_MS}
          aria-label={t("소리 느리게")}
        >
          <IoRemove aria-hidden />
        </button>
        <input
          type="range"
          className="fmSync__slider"
          style={{ "--at": (ms + SYNC_MAX_MS) / (2 * SYNC_MAX_MS) }}
          min={-SYNC_MAX_MS}
          max={SYNC_MAX_MS}
          step={SYNC_STEP_MS}
          value={ms}
          onPointerDown={() => {
            dragging.current = true;
          }}
          onPointerUp={drop}
          onPointerCancel={drop}
          onChange={move}
          aria-label={t("소리 싱크")}
          aria-valuetext={syncText(ms)}
        />
        <button
          type="button"
          className="fmIconBtn"
          onClick={() => onChange(ms + SYNC_STEP_MS)}
          disabled={ms >= SYNC_MAX_MS}
          aria-label={t("소리 빠르게")}
        >
          <IoAdd aria-hidden />
        </button>
      </div>
    </div>
  );
};

export default SyncDetail;
