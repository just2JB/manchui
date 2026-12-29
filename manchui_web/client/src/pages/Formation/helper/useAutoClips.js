import { useEffect } from "react";
import { clipBit } from "./clipSeen";
import { isBusy, pressedSince, showClip } from "./helper";
import { HELPER, useHelperOn, useHelperSetting } from "./helperSettings";

/** 3D 로 바뀌는 모습 · 이동 경로가 다 보이고 나서 */
const WAIT_MS = 900;

/** 헷갈리기 쉬운 것을 처음 켰을 때 사용법 영상을 한 번 보인다: 3D 는 방향과 몸 높이, 다음 대형은 동선 휘기 (bends: 휠 길을 보여 주는 버튼) */
export function useAutoClips(editing, { view3d, next }, bends) {
  const on = useHelperOn();
  const [seen] = useHelperSetting(HELPER.clips);
  const fresh = (id) => !(seen & clipBit(id));
  const clip = !on || !editing ? null : view3d && fresh("pose") ? "pose" : next && bends === "next" && !view3d && fresh("curve") ? "curve" : null;
  useEffect(() => {
    if (!clip) return undefined;
    const since = Date.now();
    const timer = setTimeout(() => {
      // 벌써 직접 해 보고 있으면 가로막지 않는다. 다음에 켤 때 보인다
      if (!isBusy() && !pressedSince(since)) showClip(clip);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [clip]);
}
