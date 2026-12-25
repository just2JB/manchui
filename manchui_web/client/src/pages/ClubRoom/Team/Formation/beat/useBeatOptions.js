import { useMemo } from "react";
import { SETTINGS } from "../model/editorSettings";
import { tempoGrid } from "../model/formationModel";
import { useSavedFlag, useSavedSetting } from "../ui/useSavedSetting";

/** 박자 카운트 설정 (이 브라우저에 기억) 과 이 대형의 박 계산표. 재생(usePlayback)과 박자 창(useBeat)이 같이 쓴다 */
export function useBeatOptions({ bpm, beatOffsetMs, tempoChanges }) {
  const [enabled, setEnabled] = useSavedFlag(SETTINGS.beat);
  const [countInBeats, setCountInBeats] = useSavedFlag(SETTINGS.countInBeats);
  const [metronome, setMetronome] = useSavedFlag(SETTINGS.metronome);
  const [musicOff, setMusicOff] = useSavedFlag(SETTINGS.musicOff);
  const [clickVolume, setClickVolume] = useSavedSetting(SETTINGS.clickVolume);
  const [display, setDisplay] = useSavedSetting(SETTINGS.beatDisplay);
  const [flashOne, setFlashOne] = useSavedFlag(SETTINGS.flashOne);
  /** 템포 구간까지 담은 박 계산표. 템포가 없으면 null */
  const grid = useMemo(() => tempoGrid(bpm, beatOffsetMs, tempoChanges), [bpm, beatOffsetMs, tempoChanges]);
  return {
    grid,
    /** 박자 카운트를 켰을 때만 있는 박 계산표 */
    countGrid: enabled ? grid : null,
    enabled,
    setEnabled,
    countInBeats,
    setCountInBeats,
    metronome,
    setMetronome,
    musicOff,
    setMusicOff,
    clickVolume,
    setClickVolume,
    display,
    setDisplay,
    flashOne,
    setFlashOne,
  };
}
