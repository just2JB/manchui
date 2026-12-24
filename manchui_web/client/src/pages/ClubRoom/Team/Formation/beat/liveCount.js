import { gridCount, gridIndexAt, gridTime } from "../model/formationModel";

/** 몇 번째 8카운트의 몇 박인지. 곡이 시작하기 전 박은 세지 않는다 */
export const countOf = (index, grid) => (gridTime(index, grid) >= 0 ? gridCount(index, grid) : null);

/** 8카운트의 첫 박 안인지 (무대 테두리 반짝이기) */
export const onFirstBeat = (ms, grid) => countOf(gridIndexAt(ms, grid), grid)?.beat === 1;
