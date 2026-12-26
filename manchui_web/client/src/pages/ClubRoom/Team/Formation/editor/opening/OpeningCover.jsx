import React, { useEffect, useRef, useState } from "react";
import { IoArrowBack, IoCubeOutline, IoMusicalNotes, IoPeopleOutline } from "react-icons/io5";
import { useSlow, WAKING } from "../../../../../../hooks/useSlow";
import { isReducedMotion } from "../../../../../../utils/jelly";
import { summarize } from "../../model/choreoSummary";
import { pickDoc } from "../../model/formationModel";
import { useEditorScreen } from "../hooks/useEditorScreen";
import Gathering, { GATHER_MS } from "./Gathering";
import { t } from "../../model/i18n";

const FADE_MS = 180;

/**
 * 대형을 여는 동안 편집기를 덮는 화면: 가운데 모여 있던 사람들이 첫 대형으로 선다 (앱 opening/OpeningCover.tsx 와 같다).
 * 편집기는 이 아래에서 그려지고, 다 서면 덮개가 걷힌다. 걷히기 시작하면 바로 편집기를 누를 수 있다.
 * 무대 둘레의 빈칸(fmOpening__hold)은 걷힐 때 무대가 움직여 보이지 않게, 거기 놓일 것과 같은 모양으로 자리만 잡아 둔다.
 * listed: 목록에 있던 요약 · choreography: 받은 대형 · drawn: 아래에 편집기를 그렸는지
 */
const OpeningCover = ({ listed, choreography = null, edit, drawn, onBack }) => {
  // 이미 받아 두었으면 그 대형으로, 아니면 목록에 있던 것으로. 여는 사이에 그림이 바뀌지 않게 처음 것을 쓴다
  const [summary] = useState(() => (choreography ? summarize(pickDoc(choreography)) : listed));
  const [still] = useState(isReducedMotion);
  const [stood, setStood] = useState(still);
  const [gone, setGone] = useState(false);
  const cover = useRef(null);
  const slow = useSlow(!choreography);
  const { narrow, landscape, tall } = useEditorScreen();

  useEffect(() => {
    const timer = window.setTimeout(() => setStood(true), GATHER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const leaving = drawn && stood;
  useEffect(() => {
    if (!leaving) return undefined;
    // 편집기가 화면에 나온 다음에
    const fade = cover.current.animate({ opacity: [1, 0] }, { delay: 32, duration: FADE_MS, fill: "forwards" });
    fade.onfinish = () => setGone(true);
    return () => fade.cancel();
  }, [leaving]);
  if (gone) return null;

  // 편집 화면(과 폰 세로)은 무대 아래에 설정 줄이, 재생 화면은 재생 줄이 있다
  const player = !edit && !tall;
  const stage = <Gathering preview={summary?.preview ?? null} mirrored={!edit} still={still} leaving={leaving} />;
  return (
    <div
      ref={cover}
      className={`fmEditor fmOpening${player ? " fmPlayer" : ""}`}
      style={leaving ? { pointerEvents: "none" } : undefined}
      aria-busy="true"
    >
      <header className="fmBar">
        <button type="button" className="fmIconBtn" onClick={onBack} aria-label={t("대형 목록으로")}>
          <IoArrowBack aria-hidden />
        </button>
        <h1 className="fmBar__title fmBar__title--static">{choreography?.title ?? summary?.title}</h1>
        {player ? null : (
          <div className="fmBar__group fmOpening__hold">
            <span className="fmIconBtn" />
          </div>
        )}
      </header>
      {player ? (
        <main className="fmPlayer__main">
          <div className="fmStageWrap fmPlayer__stage">{stage}</div>
          {landscape ? null : (
            <>
              <TimelineHold />
              <div className="fmPlayer__transport fmOpening__hold">
                <span className="fmPlayer__play" />
              </div>
              {summary && !summary.hasAudio ? <p className="fmPlayer__audioNote fmOpening__hold">{t("음원 없음")}</p> : null}
              <section className="fmPlayer__settings" />
            </>
          )}
        </main>
      ) : (
        <div className="fmBody">
          <main className="fmMain">
            <div className="fmTools fmOpening__hold">
              <span className="fmToggle">
                <IoCubeOutline aria-hidden /> 3D
              </span>
            </div>
            <div className="fmStageWrap">{stage}</div>
            {landscape ? null : (
              <>
                <div className="fmDeck fmOpening__hold">
                  <div className="fmActions">
                    <span className="fmActions__btn">
                      <IoPeopleOutline aria-hidden /> {t("인원")}
                    </span>
                    {narrow ? (
                      <>
                        <span className="fmActions__btn fmActions__memo">
                          <IoPeopleOutline aria-hidden /> {t("메모")}
                        </span>
                        <span className="fmActions__break" />
                        <div className="fmActions__zoom">
                          <div className="fmZoom">
                            <span className="fmZoom__btn" />
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                  {narrow ? null : <AudioHold />}
                </div>
                <TimelineHold />
              </>
            )}
          </main>
        </div>
      )}
      {tall ? (
        <div className="fmAudioDock">
          <AudioHold />
        </div>
      ) : null}
      {slow ? (
        <p className="fmOpening__waking" role="status">
          {t(WAKING)}
        </p>
      ) : null}
    </div>
  );
};

const TimelineHold = () => (
  <div className="fmTl fmOpening__hold">
    <div className="fmTl__ruler" />
    <div className="fmTl__track" />
  </div>
);

const AudioHold = () => (
  <div className="fmAudio fmOpening__hold">
    <span className="fmAudio__time">0:00</span>
    <div className="fmAudio__controls">
      <span className="fmAudio__play" />
    </div>
    <div className="fmAudio__pick">
      <span className="fmAudio__track">
        <IoMusicalNotes aria-hidden /> {t("음원")}
      </span>
    </div>
  </div>
);

export default OpeningCover;
