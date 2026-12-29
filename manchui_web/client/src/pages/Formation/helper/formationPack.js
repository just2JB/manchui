import { clipBit } from "./clipSeen";
import { whyNot } from "./helper";
import { CLIPS, CLIP_IDS } from "./helperClips";
import { HELPER } from "./helperSettings";
import { HOW, SPOTS, TOPICS, findTopics, suggestTopics } from "./helperTopics";

/** 대형 서비스의 도우미 꾸러미 @type {import("./pack").Pack} */
export const formationPack = {
  spots: SPOTS,
  how: HOW,
  topics: TOPICS,
  tips: ["music", "people", "spacing", "pose", "volume", "rate"].flatMap((id) => TOPICS.filter((one) => one.id === id)),
  find: findTopics,
  suggest: suggestTopics,
  useWhyNot: () => whyNot,
  clips: {
    all: CLIPS,
    ids: CLIP_IDS,
    tries: { select: "area", pose: "pose", curve: "curve", card: "card", loop: "loop" },
    seen: HELPER.clips,
    bit: clipBit,
  },
};
