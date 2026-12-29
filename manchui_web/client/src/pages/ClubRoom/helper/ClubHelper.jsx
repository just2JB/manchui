import React, { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { lazyPart } from "../../../layouts/lazyPage";
import { whenIdle } from "../../../utils/whenIdle";
import HelperHost from "../../Formation/helper/HelperHost";
import { useHelperSetting } from "../../Formation/helper/helperSettings";
import { CLUB_HELPER } from "./clubHelperSettings";
import { CLUB_RULES } from "./clubRules";

const load = () => import("./ClubHelperLive");
const Live = lazyPart(load);

/** 동아리방의 도우미: 물어보면 버튼까지 안내하고, 처음 온 사람과 연습을 잡는 곡장에게는 먼저 말을 건다 */
const ClubHelper = () => {
  const { user } = useAuth();
  const talks = useHelperSetting(CLUB_HELPER.on)[0] === 1 && user != null;
  const [Nudges, setNudges] = useState(null);
  useEffect(() => {
    if (!talks) return undefined;
    // 못 받아도 화면은 그대로 쓴다. 먼저 말을 걸지 않을 뿐이다
    return whenIdle(() => void import("./ClubNudges").then((code) => setNudges(() => code.default)).catch(() => {}));
  }, [talks]);
  return (
    <>
      <HelperHost at="/club" setting={CLUB_HELPER.on} rules={CLUB_RULES} load={load} Live={Live} />
      {talks && Nudges ? <Nudges /> : null}
    </>
  );
};

export default ClubHelper;
