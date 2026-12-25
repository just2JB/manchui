import { formatTime } from "../model/formationModel";
import { useTicker } from "./useTicker";

/** 지금 재생 위치 ("0:12.3"). 프레임마다가 아니라 글자가 바뀔 때만 다시 그린다 */
const LiveTime = ({ time }) => useTicker(time, formatTime);

export default LiveTime;
