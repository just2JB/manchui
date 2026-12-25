import { gridSectionAt } from "../model/formationModel";
import { useTicker } from "../playback/useTicker";

/** 재생 위치의 템포 (템포 구간마다 다르다). 템포를 안 정했으면 null */
export function useBpmNow(time, grid) {
  return useTicker(time, (t) => (grid ? grid[gridSectionAt(t, grid)].bpm : null));
}
