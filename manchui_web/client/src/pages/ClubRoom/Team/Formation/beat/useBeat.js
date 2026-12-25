import useEvent from "../../../../../hooks/useEvent";
import { useTempoEditor } from "./useTempoEditor";

/**
 * 박자 카운트: 창(BeatModal) · 재생 설정에 넘길 값(props)과 무대 · 타임라인에 그릴 박.
 *
 * options: useBeatOptions 의 값 · play: usePlayback 의 값 · audioInfo: useChoreoAudio 의 값
 * getDoc: 가장 최신 문서 · onPatch: 그 문서에 넣는다 · onOpen: 박자 창 열기
 */
export function useBeat({ doc, canEdit, options, play, rate, audioInfo, getDoc, onPatch, onOpen }) {
  const { bpm, beatOffsetMs, tempoChanges, audioAssetId } = doc;
  const { enabled, grid, countGrid, metronome, musicOff, display, flashOne } = options;
  const tempo = useTempoEditor({
    canEdit,
    getDoc,
    onPatch,
    getTimeMs: useEvent(() => play.time.get()),
    endMs: play.endMs,
    getSource: audioInfo.getSource,
  });

  return {
    /** BeatModal · PlaybackSettings · PlayerPanel 의 beat */
    props: {
      enabled,
      onEnabled: (on) => {
        options.setEnabled(on);
        // 처음 켰는데 템포가 없으면 설정 창을 연다
        if (on && !bpm) onOpen();
      },
      onOpen,
      canEdit,
      countInBeats: options.countInBeats,
      onCountInBeats: options.setCountInBeats,
      // 소리
      metronome,
      onMetronome: options.setMetronome,
      musicOff,
      onMusicOff: options.setMusicOff,
      clickVolume: options.clickVolume,
      onClickVolume: options.setClickVolume,
      // 표시
      display,
      onDisplay: options.setDisplay,
      flashOne,
      onFlashOne: options.setFlashOne,
      // 템포
      bpm,
      offsetMs: beatOffsetMs,
      grid,
      sections: bpm
        ? [
            { startMs: 0, bpm, offsetMs: beatOffsetMs },
            ...tempoChanges.map((c) => ({ startMs: c.atMs, bpm: c.bpm, offsetMs: c.offsetMs })),
          ]
        : [],
      onBpm: tempo.changeBpm,
      onMarkOne: tempo.markBeatOne,
      onNudge: tempo.nudgeBeat,
      onAddSection: tempo.addSection,
      onMoveSection: tempo.moveSection,
      onRemoveSection: tempo.removeSection,
      onAnalyze: (i) => void tempo.analyze(i),
      analyzing: tempo.analyzing,
      canAnalyze: Boolean(audioAssetId) && audioInfo.status !== "error",
      message: tempo.message,
      // 들어보기
      time: play.time,
      durationMs: play.endMs,
      onSeek: play.seek,
      playing: play.playing,
      /** 박자 카운트 · 메트로놈을 켜고 지금 위치부터 튼다 */
      onListen: () => {
        play.wakeSound();
        options.setEnabled(true);
        options.setMetronome(true);
        play.playHere();
      },
      onTapStop: play.stop,
      assetId: audioAssetId,
      getSource: audioInfo.getSource,
      // 음원이 메트로놈과 같은 시계로 나오는 중인가 (1배속 + 다 풀었을 때)
      synced: audioInfo.status === "ready" && audioInfo.synced && rate === 1,
      rateOff: rate !== 1,
    },

    enabled,
    display,
    grid,
    countGrid,
    /** 1박마다 무대 테두리를 깜빡일 때의 박 계산표 (재생 중에만) */
    flashGrid: flashOne && play.playing ? countGrid : null,
    /** 박 소리가 나게 켜 두었는지 */
    clicking: enabled && (metronome || musicOff),
    /** 무대 오른쪽 위에 카운트가 나오는지 */
    counted: Boolean(countGrid) && display !== "off",
    /** 타임라인 눈금에 그릴 템포 구간 (구간이 2개 이상일 때) */
    tempoMarks: countGrid && tempoChanges.length > 0 ? tempoChanges : null,
  };
}
