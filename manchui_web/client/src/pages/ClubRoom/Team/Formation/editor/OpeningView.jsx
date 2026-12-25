import React, { useMemo, useState } from "react";
import { IoArrowBack, IoCubeOutline, IoMusicalNotes, IoPeopleOutline } from "react-icons/io5";
import { SETTINGS, readFlag } from "../model/editorSettings";
import { normalizeStage, pickDoc } from "../model/formationModel";
import { summarize } from "../model/choreoSummary";
import DancerBody from "../stage/DancerBody";
import StageFloor from "../stage/StageFloor";
import { stageLayout } from "../stage/stageLayout";
import { useEditorScreen } from "./hooks/useEditorScreen";

/**
 * 편집기가 준비될 때까지: 목록에 보이던 제목과 무대를 편집기와 같은 자리에 먼저 그린다.
 * 무대 둘레의 빈칸(fmOpening__hold)은 편집기로 바뀔 때 무대가 움직이지 않게, 거기 놓일 것과 같은 모양으로 자리만 잡아 둔다.
 * listed: 목록에 있던 요약 · choreography: 받은 대형 (있으면 이것으로)
 */
const OpeningView = ({ listed, choreography = null, edit, onBack }) => {
  const summary = useMemo(() => (choreography ? summarize(pickDoc(choreography)) : listed), [choreography, listed]);
  const { narrow, landscape, tall } = useEditorScreen();
  // 편집 화면(과 폰 세로)은 무대 아래에 설정 줄이, 재생 화면은 재생 줄이 있다
  const player = !edit && !tall;
  return (
    <div className={`fmEditor${player ? " fmPlayer" : ""}`} aria-busy="true">
      <header className="fmBar">
        <button type="button" className="fmIconBtn" onClick={onBack} aria-label="대형 목록으로">
          <IoArrowBack aria-hidden />
        </button>
        <h1 className="fmBar__title fmBar__title--static">{summary.title}</h1>
        {player ? null : (
          <div className="fmBar__group fmOpening__hold">
            <span className="fmIconBtn" />
          </div>
        )}
      </header>
      {player ? (
        <main className="fmPlayer__main">
          <StageSketch preview={summary.preview} mirrored className=" fmPlayer__stage" />
          {landscape ? null : (
            <>
              <TimelineHold />
              <div className="fmPlayer__transport fmOpening__hold">
                <span className="fmPlayer__play" />
              </div>
              {summary.hasAudio ? null : <p className="fmPlayer__audioNote fmOpening__hold">음원 없음</p>}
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
            <StageSketch preview={summary.preview} mirrored={!edit} />
            {landscape ? null : (
              <>
                <div className="fmDeck fmOpening__hold">
                  <div className="fmActions">
                    <span className="fmActions__btn">
                      <IoPeopleOutline aria-hidden /> 인원
                    </span>
                    {narrow ? (
                      <>
                        <span className="fmActions__btn fmActions__memo">
                          <IoPeopleOutline aria-hidden /> 메모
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
        <IoMusicalNotes aria-hidden /> 음원
      </span>
    </div>
  </div>
);

/** 첫 대형의 무대. 이름은 요약에 없어 편집기가 뜰 때 나온다 */
const StageSketch = ({ preview, mirrored, className = "" }) => {
  // 보는 방향은 편집기가 기억하는 대로
  const [view] = useState(() => ({ flipped: readFlag(SETTINGS.flipped), mirrored: readFlag(SETTINGS.mirrored) }));
  const { w, h, dots, extra } = preview;
  const stage = useMemo(() => normalizeStage({ ...extra, width: w, depth: h }), [w, h, extra]);
  const layout = useMemo(
    () => stageLayout(stage, view.flipped, mirrored && view.mirrored),
    [stage, view, mirrored],
  );
  const { base, toView } = layout;
  return (
    <div className={`fmStageWrap${className}`}>
      <div className="fmStageView">
        <svg className="fmStage" viewBox={`${base.x} ${base.y} ${base.w} ${base.h}`} pointerEvents="none" aria-hidden="true">
          <StageFloor stage={stage} layout={layout} />
          {dots.map((dot, i) => {
            const p = toView(dot);
            return (
              <g key={i} className="fmDancer" style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
                <DancerBody index={i} color={dot.c} />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export default OpeningView;
