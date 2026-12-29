import { useEffect, useRef } from "react";
import { isBusy, pressedSince, showClip } from "../../Formation/helper/helper";
import { useHelperSetting } from "../../Formation/helper/helperSettings";
import { clubClipBit } from "./clubClipSeen";
import { CLUB_HELPER } from "./clubHelperSettings";

/** 표가 다 놓이고 나서 */
const WAIT_MS = 900;

/** 누르는 법이 헷갈리는 표를 처음 열었을 때 사용법 영상을 한 번 보인다 @param {import("./clubClips").ClubClipId} id @param {boolean} ready 표가 보이는지 */
export function useClubClip(id, ready) {
  const [on] = useHelperSetting(CLUB_HELPER.on);
  const [seen] = useHelperSetting(CLUB_HELPER.clips);
  const due = ready && on === 1 && !(seen & clubClipBit(id));
  /** 이 화면에서 표가 처음 보인 때. 껐다 켠 것은 처음이 아니다 */
  const sinceRef = useRef(0);
  useEffect(() => {
    if (!due) return undefined;
    sinceRef.current ||= Date.now();
    const timer = setTimeout(() => {
      // 벌써 칠하고 있거나 안내를 따라왔으면 가로막지 않는다. 다음에 열 때 보인다
      if (!isBusy() && !pressedSince(sinceRef.current)) showClip(id);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [due, id]);
}
