const mongoose = require("mongoose");
const Asset = require("../models/Asset");
const Choreography = require("../models/Choreography");

/**
 * 한 사람 · 한 팀이 서버에 둘 수 있는 양.
 * 대형 계정은 누구나 만들 수 있어서, 한 사람이 저장 공간을 다 써 모두가 못 쓰게 되는 일을 막는다.
 */
const MAX_CHOREOGRAPHIES = 100;
/** 휴지통에 있는 것까지 더한 수. 만들고 지우기를 되풀이해도 끝이 있게 한다 */
const MAX_WITH_TRASH = 300;
/** 음원을 모두 더한 크기. 개인 대형은 올린 사람마다, 팀 대형은 팀마다 센다 */
const MAX_AUDIO_TOTAL_BYTES = 1024 * 1024 * 1024;

/** owner: { teamId } 또는 { ownerId } */
const countChoreographies = ({ teamId, ownerId }, where) =>
  Choreography.countDocuments({ ...(teamId ? { teamId } : { ownerId, teamId: null }), ...where });

/** 대형을 하나 더 만들 수 없으면 보여 줄 말, 만들 수 있으면 null */
async function whyNoMoreChoreographies(owner) {
  const [live, all] = await Promise.all([countChoreographies(owner, { deletedAt: null }), countChoreographies(owner)]);
  if (live >= MAX_CHOREOGRAPHIES) {
    return `${owner.teamId ? "대형은 팀당" : "개인 대형은"} ${MAX_CHOREOGRAPHIES}개까지 만들 수 있어요.`;
  }
  return all >= MAX_WITH_TRASH ? "휴지통이 가득 찼어요. 휴지통을 비운 뒤 다시 해 주세요." : null;
}

const AUDIO_FULL = `음원 저장 공간 ${MAX_AUDIO_TOTAL_BYTES / 1024 ** 3}GB가 가득 찼어요. 안 쓰는 음원을 지워 주세요.`;

/** 이 팀(teamId 가 없으면 이 사람의 개인 대형)에 음원을 size 만큼 더 둘 수 있는지 */
async function hasRoomForAudio({ teamId, actor }, size) {
  const toId = (id) => new mongoose.Types.ObjectId(String(id));
  const mine = teamId
    ? { teamId: toId(teamId) }
    : { scope: "choreography", teamId: null, uploadedBy: { $in: actor.ids.map(toId) } };
  const [used] = await Asset.aggregate([
    { $match: { ...mine, status: { $in: ["pending", "ready"] } } },
    { $group: { _id: null, bytes: { $sum: "$size" } } },
  ]);
  return (used?.bytes ?? 0) + size <= MAX_AUDIO_TOTAL_BYTES;
}

module.exports = { MAX_CHOREOGRAPHIES, AUDIO_FULL, countChoreographies, whyNoMoreChoreographies, hasRoomForAudio };
