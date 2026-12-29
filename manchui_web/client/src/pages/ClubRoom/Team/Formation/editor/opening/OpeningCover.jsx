import React, { useEffect, useRef, useState } from "react";
import { IoArrowBack } from "react-icons/io5";
import { useSlow, WAKING } from "../../../../../../hooks/useSlow";
import { isReducedMotion } from "../../../../../../utils/jelly";
import { t } from "../../model/i18n";
import OpeningMark, { FIRST_POSE_MS } from "./OpeningMark";

/** 움직임 줄이기에서는 표시가 서 있기만 해서 이만큼만 보인다 */
const STILL_MS = 300;
const FADE_MS = 180;

/**
 * 대형을 여는 동안 편집기를 덮는 로딩 화면 (앱 opening/OpeningCover.tsx 와 같다).
 * 편집기는 이 아래에서 그려지고, 다 그려지면 덮개가 걷힌다. 걷히기 시작하면 바로 편집기를 누를 수 있다.
 * waiting: 서버의 답을 기다리는 중인지 · drawn: 아래에 편집기를 그렸는지
 */
const OpeningCover = ({ title, waiting, drawn, onBack }) => {
  const [still] = useState(isReducedMotion);
  const [posed, setPosed] = useState(false);
  const [gone, setGone] = useState(false);
  const cover = useRef(null);
  const slow = useSlow(waiting);

  // 바로 열려도 번쩍이고 지나가지 않게, 첫 대형으로 설 때까지는 보인다
  useEffect(() => {
    const timer = window.setTimeout(() => setPosed(true), still ? STILL_MS : FIRST_POSE_MS);
    return () => window.clearTimeout(timer);
  }, [still]);

  const leaving = drawn && posed;
  useEffect(() => {
    if (!leaving) return undefined;
    // 편집기가 화면에 나온 다음에
    const fade = cover.current.animate({ opacity: [1, 0] }, { delay: 32, duration: FADE_MS, fill: "forwards" });
    fade.onfinish = () => setGone(true);
    return () => fade.cancel();
  }, [leaving]);
  if (gone) return null;

  return (
    <div ref={cover} className={`fmEditor fmOpening${leaving ? " is-leaving" : ""}`} aria-busy="true">
      <header className="fmBar">
        <button type="button" className="fmIconBtn" onClick={onBack} aria-label={t("대형 목록으로")}>
          <IoArrowBack aria-hidden />
        </button>
        <h1 className="fmBar__title fmBar__title--static">{title}</h1>
      </header>
      <div className="fmOpening__middle" role="status">
        <OpeningMark still={still} />
        <p>{slow ? t(WAKING) : t("대형 여는 중")}</p>
      </div>
    </div>
  );
};

export default OpeningCover;
