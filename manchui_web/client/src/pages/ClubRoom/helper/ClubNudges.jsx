import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import useEvent from "../../../hooks/useEvent";
import { nudge } from "../../Formation/helper/helper";
import { useHelperSetting } from "../../Formation/helper/helperSettings";
import { isTeamLeader } from "../Team/teamUtils";
import { CLUB_HELPER, isTold, noteTold } from "./clubHelperSettings";
import { teamOfPath, useClubTeam, useLeadTeam, usePlan } from "./useClubTeam";

/** 화면이 다 놓이고 나서 */
const WAIT_MS = 1200;
/** 곡장 · 부곡장이 놓치기 쉬운 차례에만 @type {Record<string, (plan: { waiting: number }) => string>} */
const WORDS = {
  invite: () => "팀원 초대하기",
  pick: ({ waiting }) => (waiting ? "일정 종합 마감 · 시간 고르기" : "답이 다 모였어요 · 시간 고르기"),
  place: () => "연습 장소 정하기",
};

/** 앉아 있는 도우미가 먼저 말을 건다: 처음에는 여기 있다고, 팀 화면에서는 지금 할 차례를. 한 번씩만 */
const ClubNudges = () => {
  const { pathname } = useLocation();
  const { userId, team } = useClubTeam();
  const here = team && teamOfPath(pathname) === String(team._id) && !pathname.replace(/\/$/, "").endsWith("/settings") ? team : null;
  const plan = usePlan(here, userId);
  const go = useLeadTeam();
  const [met, setMet] = useHelperSetting(CLUB_HELPER.met);
  const now = plan?.now;
  const words = here && isTeamLeader(here, userId) && now ? WORDS[now.id]?.(plan) : null;
  const key = !met ? "met" : words ? `${now.id}:${here._id}:${now.id === "pick" ? plan.poll?._id : ""}` : null;

  const say = useEvent(() => {
    if (key === "met") {
      if (nudge("물어볼 때는 여기")) setMet(1);
    } else if (nudge(words, () => go(now.topic, here))) noteTold(key);
  });
  useEffect(() => {
    if (!key || isTold(key)) return undefined;
    const timer = setTimeout(say, WAIT_MS);
    return () => clearTimeout(timer);
  }, [key, pathname, say]);
  return null;
};

export default ClubNudges;
