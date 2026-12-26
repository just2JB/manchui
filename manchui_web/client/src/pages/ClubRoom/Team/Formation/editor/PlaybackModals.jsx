import React, { useCallback } from "react";
import { useManchuiModal } from "../../../../../hooks/ManchuiModal";
import BeatModal from "../beat/BeatModal";
import { setNote } from "../model/formationModel";
import ExportSheet from "../panels/ExportSheet";
import FormationNote from "../panels/FormationNote";
import PlaybackSettings from "../playback/PlaybackSettings";
import PlaybackSheet from "../playback/PlaybackSheet";
import { OptionSheet } from "../ui/OptionTiles";
import { t } from "../model/i18n";

/**
 * 편집 · 재생 모드가 같이 쓰는 창: 시작 카운트 · 재생 설정(음원) · 박자 카운트 · 메모 · 내보내기.
 * windows: useWindows 의 값 · settings: 재생 설정 (Editor.jsx) · audio: useAudioLink 의 값
 */
const PlaybackModals = ({ history, choreoId, canEdit, windows, settings, audio, flipped }) => {
  const modal = useManchuiModal();
  const { doc, commit } = history;
  const { shown, close } = windows;
  const closePlayback = useCallback(() => close("playback"), [close]);
  const closeBeat = useCallback(() => close("beat"), [close]);
  const closeBoth = useCallback(() => close("playback", "beat"), [close]);
  const noteIndex = shown.note ? doc.formations.findIndex((f) => f.id === shown.note.id) : -1;
  const noted = doc.formations[noteIndex];

  return (
    <>
      {shown.count ? (
        <OptionSheet title={t("시작 카운트")} anchor={shown.count.anchor} onClose={() => close("count")}>
          <PlaybackSettings {...settings} only="count" />
        </OptionSheet>
      ) : null}
      <PlaybackSheet
        open={shown.playback}
        onClose={closePlayback}
        choreoId={choreoId}
        canEdit={canEdit}
        assetId={doc.audioAssetId}
        onChangeAsset={audio.connect}
        onAssetDeleted={audio.forget}
        onDownload={(id) => void audio.download(id)}
        settings={settings}
      />
      {shown.beat ? (
        // 재생 설정 창에서 넘어왔으면 뒤로 가기로 돌아가고, 닫기는 둘 다 닫는다
        <BeatModal beat={settings.beat} onBack={shown.playback ? closeBeat : undefined} onClose={closeBoth} />
      ) : null}
      {noted ? (
        <FormationNote
          key={noted.id}
          formation={noted}
          index={noteIndex}
          canEdit={canEdit}
          onSave={(text) => commit(setNote(doc, noteIndex, text))}
          anchor={shown.note.anchor}
          onClose={() => close("note")}
        />
      ) : null}
      {shown.share ? (
        <ExportSheet
          doc={doc}
          modal={modal}
          anchor={shown.share.anchor}
          flipped={flipped}
          onClose={() => close("share")}
        />
      ) : null}
    </>
  );
};

export default PlaybackModals;
