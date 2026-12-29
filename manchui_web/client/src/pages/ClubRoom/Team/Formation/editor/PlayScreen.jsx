import React, { useState } from "react";
import { IoChatbubbleOutline, IoCreateOutline } from "react-icons/io5";
import PlayerPanel, { ViewTiles } from "../playback/PlayerPanel";
import PlayerTransport from "../playback/PlayerTransport";
import StageWrap from "../stage/StageWrap";
import InSlot from "../ui/InSlot";
import { EditorSeat } from "../../../../Formation/helper/HelperSeat";
import PracticeBar from "../../../../Formation/helper/PracticeBar";
import { BackButton, PlayBadge, ShareButton } from "./BarParts";
import { NowName, NowNote, StageStatus } from "./StageInfo";
import StagePane from "./StagePane";
import TimelineDock from "./TimelineDock";
import { t } from "../model/i18n";

/** 재생 모드 (PC · 폰 가로): 무대를 크게, 재생 설정은 펼쳐 둔다 */
const PlayScreen = ({
  doc,
  canEdit,
  landscape,
  focus,
  fold,
  now,
  play,
  view,
  selection,
  beat,
  settings,
  audio,
  audioStatus,
  windows,
  practice,
  onBack,
  onEdit,
}) => {
  const [dock, setDock] = useState(null); // 폰 가로: 타임라인 · 재생 줄을 그릴 맨 아래 칸
  const slot = landscape ? dock : null;
  const openSettings = (e) => windows.openAt("playback", e);

  return (
    <>
      <header className="fmBar">
        <BackButton onBack={onBack} />
        <h1 className="fmBar__title fmBar__title--static">{doc.title}</h1>
        <PlayBadge />
        <div className="fmPlayer__actions">
          <EditorSeat asleep={play.playing || play.counting} />
          {canEdit ? (
            <button type="button" className="fmBtn fmBtn--small fmBar__mode" data-spot="to-edit" onClick={onEdit} title={t("편집 모드로")}>
              <IoCreateOutline aria-hidden /> {t("편집")}
            </button>
          ) : null}
          <ShareButton windows={windows} />
        </div>
      </header>

      <main className="fmPlayer__main">
        {practice ? <PracticeBar practice={practice} asleep={play.playing} /> : null}
        <StageWrap time={play.time} flashGrid={beat.flashGrid} className="fmPlayer__stage">
          <StagePane
            doc={doc}
            now={now}
            view={view}
            selection={selection}
            onSelect={selection.set}
            mirrored={view.mirrored}
            focused={focus.on}
            onToggleFocus={focus.toggle}
          />
          {/* 칸을 따로 차지하지 않게 무대 왼쪽 아래에 겹쳐 둔다 */}
          {focus.on ? null : (
            <div className="fmPlayer__name">
              <NowName now={now} />
              {canEdit ? (
                <button
                  type="button"
                  className="fmPlayer__memo fmCmtBtn"
                  data-spot="memo"
                  onClick={(e) => windows.openAt("note", e, { id: now.formation.id })}
                  aria-label={now.note ? t("메모 고치기") : t("메모 쓰기")}
                  title={t("메모")}
                >
                  <IoChatbubbleOutline aria-hidden />
                  {now.note ? <span className="fmCmtBtn__dot" aria-hidden="true" /> : null}
                </button>
              ) : null}
            </div>
          )}
          {focus.on ? null : <NowNote now={now} low={beat.counted} />}
          <StageStatus now={now} play={play} beat={beat} focused={focus.on} />
        </StageWrap>

        <TimelineDock slot={slot} fold={fold} play={play} now={now} beat={beat} doc={doc} />
        <InSlot slot={slot}>
          <PlayerTransport
            play={play}
            settings={settings}
            onOpenCount={(e) => windows.openAt("count", e)}
            onOpenSettings={landscape ? openSettings : undefined}
          />
        </InSlot>
        {audioStatus === "error" ? (
          <p className="fmPlayer__audioNote">{t("음원을 불러오지 못했어요")}</p>
        ) : !doc.audioAssetId ? (
          <p className="fmPlayer__audioNote">{t("음원 없음")}</p>
        ) : null}

        {landscape ? (
          <ViewTiles view={view} />
        ) : (
          <PlayerPanel
            view={view}
            settings={settings}
            hasAudio={Boolean(doc.audioAssetId)}
            canEdit={canEdit}
            onOpenAudio={openSettings}
            onExport={(e) => windows.openAt("share", e)}
            onDownload={() => void audio.download(doc.audioAssetId)}
          />
        )}
      </main>
      <div className="fmAudioDock" ref={setDock} />
    </>
  );
};

export default PlayScreen;
