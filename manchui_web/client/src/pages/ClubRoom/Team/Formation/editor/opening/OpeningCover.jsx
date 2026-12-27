import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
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
 * 대형을 여는 동안 편집기를 덮는 화면: 온 화면에 흩어져 있던 사람들이 첫 대형으로 모인다 (앱 opening/OpeningCover.tsx 와 같다).
 * 편집기는 이 아래에서 그려지고, 다 서면 덮개가 걷힌다. 걷히기 시작하면 바로 편집기를 누를 수 있다.
 * listed: 목록에 있던 요약 · choreography: 받은 대형 · waiting: 받을 것이 남아 있어 편집기를 아직 그릴 수 없는지 · drawn: 아래에 편집기를 그렸는지
 */
const OpeningCover = ({ listed, choreography = null, edit, waiting, drawn, onBack }) => {
  // 이미 받아 두었으면 그 대형으로, 아니면 목록에 있던 것으로. 여는 사이에 그림이 바뀌지 않게 처음 안 것을 쓴다
  const [summary, setSummary] = useState(choreography ? null : listed);
  if (!summary && choreography) setSummary(summarize(pickDoc(choreography)));
  const [still] = useState(isReducedMotion);
  const [stood, setStood] = useState(still);
  const [gone, setGone] = useState(false);
  const cover = useRef(null);
  const slow = useSlow(!choreography);
  const { narrow, landscape, tall } = useEditorScreen();
  const { under, open, slot, places } = usePlaces();

  useEffect(() => {
    if (waiting) return undefined;
    const timer = window.setTimeout(() => setStood(true), GATHER_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);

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
  const stage = <div className="fmStageView" ref={slot} />;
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
      <div className="fmOpening__under" ref={under}>
        {/* 편집기의 무대가 어디에 놓일지 재려고, 무대와 그 둘레에 놓일 것의 자리만 잡아 둔다 */}
        {player ? (
          <main className="fmPlayer__main fmOpening__hold">
            <div className="fmStageWrap fmPlayer__stage">{stage}</div>
            {landscape ? null : (
              <>
                <TimelineHold />
                <div className="fmPlayer__transport">
                  <span className="fmPlayer__play" />
                </div>
                {summary && !summary.hasAudio ? <p className="fmPlayer__audioNote">{t("음원 없음")}</p> : null}
                <section className="fmPlayer__settings" />
              </>
            )}
          </main>
        ) : (
          <div className="fmBody fmOpening__hold">
            <main className="fmMain">
              <div className="fmTools">
                <span className="fmToggle">
                  <IoCubeOutline aria-hidden /> 3D
                </span>
              </div>
              <div className="fmStageWrap">{stage}</div>
              {landscape ? null : (
                <>
                  <div className="fmDeck">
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
          <div className="fmAudioDock fmOpening__hold">
            <AudioHold />
          </div>
        ) : null}
        <div className="fmOpening__open" ref={open} />
        {places ? <Gathering preview={summary?.preview ?? null} mirrored={!edit} {...places} waiting={waiting} still={still} /> : null}
        {slow ? (
          <p className="fmOpening__waking" role="status">
            {t(WAKING)}
          </p>
        ) : null}
      </div>
    </div>
  );
};

/**
 * 위쪽 줄 아래(under)의 크기 w × h 와, 그 안에서 사람들이 흩어져 서는 곳(open) · 편집기의 무대가 놓일 칸(slot).
 * 그리기 전에 재서 한 박자 늦게 나타나지 않는다
 */
function usePlaces() {
  const under = useRef(null);
  const open = useRef(null);
  const slot = useRef(null);
  const [places, setPlaces] = useState(null);
  // 배치가 바뀌면 재는 칸도 바뀐다
  useLayoutEffect(() => {
    if (!under.current) return undefined;
    const measure = () => {
      const { left, top, width: w, height: h } = under.current.getBoundingClientRect();
      const [openAt, slotAt] = [open, slot].map(({ current }) => {
        const box = current.getBoundingClientRect();
        return { x: box.left - left, y: box.top - top, w: box.width, h: box.height };
      });
      const next = { w, h, open: openAt, slot: slotAt };
      setPlaces((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const { current } of [under, slot]) watch.observe(current);
    return () => watch.disconnect();
  });
  return { under, open, slot, places };
}

const TimelineHold = () => (
  <div className="fmTl">
    <div className="fmTl__ruler" />
    <div className="fmTl__track" />
  </div>
);

const AudioHold = () => (
  <div className="fmAudio">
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
