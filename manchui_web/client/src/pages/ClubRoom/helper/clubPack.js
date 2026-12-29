import { CLUB_CLIPS, CLUB_CLIP_IDS } from "./clubClips";
import { clubClipBit } from "./clubClipSeen";
import { CLUB_HELPER } from "./clubHelperSettings";
import { CLUB_LOOKS } from "./clubLooks";
import { ClubNow, PlanAnswer } from "./ClubNow";
import { HOW, SPOTS, TOPICS, findTopics, suggestTopics, topicOf } from "./clubTopics";
import { useClubFit, useClubInstead, useClubWhyNot } from "./useClubTeam";

/** 동아리방의 도우미 꾸러미 @type {import("../../Formation/helper/pack").Pack} */
export const clubPack = {
  spots: SPOTS,
  how: HOW,
  topics: TOPICS,
  tips: ["plan", "invite", "answer", "reserve", "practice-place", "team-new", "recommend-new"].map(topicOf),
  find: findTopics,
  suggest: suggestTopics,
  useWhyNot: useClubWhyNot,
  useFit: useClubFit,
  useInstead: useClubInstead,
  clips: { all: CLUB_CLIPS, ids: CLUB_CLIP_IDS, tries: { invite: "invite", plan: "poll-new", paint: "answer", pick: "practice-add" }, seen: CLUB_HELPER.clips, bit: clubClipBit },
  looks: CLUB_LOOKS,
  // 사이드바가 있는 넓은 화면에서만 오른쪽 위에 연다 (ClubRoomNavbar.css)
  wide: "(min-width: 1024px)",
  className: "fmHelper--club",
  Now: ClubNow,
  answers: { plan: PlanAnswer },
};
