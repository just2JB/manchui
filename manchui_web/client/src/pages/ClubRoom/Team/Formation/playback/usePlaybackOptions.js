import { SETTINGS } from "../model/editorSettings";
import { useSavedSetting } from "../ui/useSavedSetting";

/** 재생 설정 (이 브라우저에 기억): 배속 · 볼륨 · 소리 싱크 · 시작 카운트 */
export function usePlaybackOptions() {
  const [rate, setRate] = useSavedSetting(SETTINGS.rate);
  const [volume, setVolume] = useSavedSetting(SETTINGS.volume);
  const [soundSync, setSoundSync] = useSavedSetting(SETTINGS.soundSync);
  const [countdownSec, setCountdownSec] = useSavedSetting(SETTINGS.countdown);
  return { rate, setRate, volume, setVolume, soundSync, setSoundSync, countdownSec, setCountdownSec };
}
