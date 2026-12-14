const mongoose = require("mongoose");
const Team = require("../models/Team");
const User = require("../models/User");
const Practice = require("../models/Practice");
const TeamPoll = require("../models/TeamPoll");
const {
  releaseScheduleHoldbacks,
  releaseScheduleHoldbacksForPractices,
} = require("./practiceScheduleHold");
const { normalizeScheduleDate } = require("./scheduleDate");
const { deleteTeamAssets, deleteTeamChoreographies } = require("./teamAssets");
const { planTeamAfterRemoval, applyTeamPlan } = require("./teamHandover");

/**
 * 팀을 지울 때 연습 정리: 연습실이 배정된 연습은 결산 기록으로 남기고(팀 이름·색 저장),
 * 연습실이 없는 연습만 지운다. 멤버 일정에서 비워 둔 시간은 모두 되돌린다.
 */
async function removeTeamPracticesKeepingPlaceRecords(team) {
  const teamId = String(team._id);
  const teamPractices = await Practice.find({ teamId });
  await releaseScheduleHoldbacksForPractices(teamPractices);
  const hasPlace = (practice) => {
    const place = String(practice.place ?? "").trim();
    return place && place !== "미확정";
  };
  const keepIds = teamPractices.filter(hasPlace).map((practice) => practice._id);
  const dropIds = teamPractices.filter((practice) => !hasPlace(practice)).map((practice) => practice._id);
  if (dropIds.length > 0) await Practice.deleteMany({ _id: { $in: dropIds } });
  if (keepIds.length > 0) {
    // 결산에 필요한 것만 남기고 참석자 이름(멤버·게스트)은 지운다
    const deletedAt = new Date();
    await Practice.bulkWrite(
      teamPractices.filter(hasPlace).map((practice) => ({
        updateOne: {
          filter: { _id: practice._id },
          update: {
            $set: {
              teamNameSnapshot: team.name ?? null,
              teamColorSnapshot: team.teamColor ?? null,
              teamDeletedAt: deletedAt,
              memberCountSnapshot:
                (Array.isArray(practice.members) ? practice.members.length : 0) +
                (Array.isArray(practice.guestNames) ? practice.guestNames.length : 0),
              members: [],
              memberByHour: [],
              guestNames: [],
              scheduleHoldbacks: [],
            },
          },
        },
      })),
    );
  }
  return { kept: keepIds.length, deleted: dropIds.length };
}

/** 팀과 딸린 것(투표 · 대형 · 음원)을 지운다. 연습실이 배정된 연습은 결산 기록으로 남긴다 */
async function deleteTeamCompletely(team) {
  await removeTeamPracticesKeepingPlaceRecords(team);
  await TeamPoll.deleteMany({ teamId: String(team._id) });
  await deleteTeamChoreographies(team._id);
  await deleteTeamAssets(team._id);
  await Team.findByIdAndDelete(team._id);
}

/**
 * 지워진 계정이 팀에 남아 있거나 곡장이 팀에 없으면(예전 데이터) 정리한다.
 * 남는 팀원이 없으면 건드리지 않는다 (임원진이 관리 화면에서 지우도록).
 * existingIds: 팀원 가운데 지금 있는 계정 id
 */
async function repairTeamMembers(team, existingIds) {
  const alive = new Set((existingIds ?? []).map(String));
  const missing = (team.members || [])
    .filter((member) => member != null && !alive.has(String(member)))
    .map(String);
  const plan = planTeamAfterRemoval(team, missing);
  if (plan.remove || !plan.changed) return false;
  applyTeamPlan(team, plan);
  await team.save();
  return true;
}

/** 오늘 (한국 시간) YYYY-MM-DD */
function todayKeyKst(now = Date.now()) {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * 팀에서 빠진 사람을 그 팀의 오늘 이후 연습 명단에서 빼고,
 * 그 연습 때문에 비워 둔 본인 일정도 되돌린다. 지난 연습은 기록으로 남긴다.
 */
async function dropFromUpcomingPractices(teamId, userId) {
  const id = String(userId);
  const today = todayKeyKst();
  const practices = await Practice.find({ teamId: String(teamId) });
  let changed = 0;
  for (const practice of practices) {
    const day = normalizeScheduleDate(practice.date);
    if (!day || day < today) continue;
    const listed = (practice.members || []).some((member) => String(member) === id);
    const slots = (practice.memberByHour || []).map((slot) =>
      typeof slot.toObject === "function" ? slot.toObject() : { ...slot },
    );
    const inSlots = slots.some((slot) => (slot.members || []).some((member) => String(member) === id));
    const holds = (practice.scheduleHoldbacks || []).filter((hold) => String(hold.userId) === id);
    if (!listed && !inSlots && holds.length === 0) continue;
    if (holds.length > 0) {
      await releaseScheduleHoldbacks({ _id: practice._id, scheduleHoldbacks: holds });
    }
    await Practice.updateOne(
      { _id: practice._id },
      {
        $set: {
          members: (practice.members || []).filter((member) => String(member) !== id),
          memberByHour: slots.map((slot) => ({
            ...slot,
            members: (slot.members || []).filter((member) => String(member) !== id),
          })),
          scheduleHoldbacks: (practice.scheduleHoldbacks || []).filter(
            (hold) => String(hold.userId) !== id,
          ),
        },
      },
    );
    changed += 1;
  }
  return changed;
}

/** 팀원 가운데 계정이 이미 지워진 id (예전 데이터). 곡장을 넘길 때 이 사람들은 빼고 고른다 */
async function ghostMemberIds(team) {
  const ids = (team.members || []).filter((member) => member != null).map(String);
  const valid = ids.filter((id) => mongoose.isValidObjectId(id));
  const alive = valid.length
    ? await User.find({ _id: { $in: valid } }).select("_id").lean()
    : [];
  const aliveSet = new Set(alive.map((user) => String(user._id)));
  return ids.filter((id) => !aliveSet.has(id));
}

module.exports = {
  removeTeamPracticesKeepingPlaceRecords,
  deleteTeamCompletely,
  repairTeamMembers,
  ghostMemberIds,
  dropFromUpcomingPractices,
  todayKeyKst,
};
