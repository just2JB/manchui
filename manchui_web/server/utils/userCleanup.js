const mongoose = require("mongoose");
const Team = require("../models/Team");
const Schedule = require("../models/Schedule");
const TeamPoll = require("../models/TeamPoll");
const Reservation = require("../models/Reservation");
const SongRecommendation = require("../models/SongRecommendation");
const { planTeamAfterRemoval, applyTeamPlan } = require("./teamHandover");
const { deleteTeamCompletely, ghostMemberIds, dropFromUpcomingPractices } = require("./teamCleanup");
const { deleteUserChoreographies, deleteUserAssets } = require("./teamAssets");
const { isPastReservationEnd } = require("./reservationRetention");
const FormationAccount = require("../models/FormationAccount");
const FormationBlock = require("../models/FormationBlock");

/** 지워진 계정 대신 보여 줄 이름 */
const LEFT_MEMBER = "탈퇴한 부원";

function idsOf(list) {
  return (Array.isArray(list) ? list : [])
    .map((item) => String(item?._id ?? item ?? ""))
    .filter((id) => mongoose.isValidObjectId(id));
}

/**
 * 계정을 지운 뒤(본인 탈퇴 · 임원진 강제 탈퇴) 남은 것을 정리한다.
 * - 팀: 빠지고, 곡장이었으면 부곡장 → 없으면 먼저 들어온 팀원에게 넘긴다. 혼자였던 팀은 지운다
 *   (연습실이 배정된 연습은 결산 기록으로 남김).
 * - 연습 가능 시간(일정 종합 응답 · 예전 개인 일정): 지운다.
 * - 예약: 아직 안 끝난 일반 예약은 취소해 자리를 비운다. 지난 예약 · 관리자 예약은 기록으로 남긴다.
 * - 곡 추천: 글은 남기고 글쓴이를 '탈퇴한 부원'으로. 누른 좋아요 · 스크랩은 숫자에서 뺀다.
 * - 개인 대형 · 개인 파일: 지운다 (팀 대형 · 대형 메모는 팀 것이라 남김).
 * - 대형 앱 계정: 연동만 푼다 (앱 계정과 앱에서 올린 대형은 그 계정 것이라 남김).
 * - 대형 댓글에서 차단한 사람: 목록을 지운다.
 * 단계마다 따로 해서 하나가 실패해도 나머지는 한다.
 * user: 지운 User 문서 (좋아요 · 스크랩 목록이 필요)
 */
async function cleanupDeletedUser(user) {
  const id = String(user?._id ?? "");
  if (!mongoose.isValidObjectId(id)) return {};
  const done = {};
  const step = async (name, fn) => {
    try {
      done[name] = await fn();
    } catch (err) {
      console.error(`user cleanup ${name}:`, err?.name, err?.message);
    }
  };

  await step("teams", async () => {
    const teams = await Team.find({
      $or: [
        { members: { $in: [id, new mongoose.Types.ObjectId(id)] } },
        { leaderId: id },
        { coLeaderIds: id },
      ],
    });
    let handed = 0;
    let removed = 0;
    for (const team of teams) {
      const plan = planTeamAfterRemoval(team, [id, ...(await ghostMemberIds(team))]);
      if (plan.remove) {
        await deleteTeamCompletely(team);
        removed += 1;
        continue;
      }
      if (plan.handedTo) handed += 1;
      applyTeamPlan(team, plan);
      await team.save();
      await dropFromUpcomingPractices(team._id, id);
    }
    return { teams: teams.length, handed, removed };
  });

  await step("pollResponses", async () => {
    const result = await TeamPoll.updateMany(
      { "responses.userId": id },
      { $pull: { responses: { userId: id } } },
    );
    return result.modifiedCount;
  });

  await step("schedules", async () => (await Schedule.deleteMany({ userId: id })).deletedCount);

  await step("reservations", async () => {
    const list = await Reservation.find({ userId: id, bookingType: { $ne: "admin" } }).lean();
    const now = new Date();
    const upcoming = list.filter((r) => !isPastReservationEnd(r, now)).map((r) => r._id);
    if (upcoming.length > 0) await Reservation.deleteMany({ _id: { $in: upcoming } });
    return upcoming.length;
  });

  await step("recommendations", async () => {
    const authored = await SongRecommendation.updateMany(
      { authorId: id },
      { $set: { authorLabel: LEFT_MEMBER } },
    );
    const likes = idsOf(user.recommendationLikes);
    const scraps = idsOf(user.recommendationScraps);
    if (likes.length > 0) {
      await SongRecommendation.updateMany(
        { _id: { $in: likes }, likeCount: { $gt: 0 } },
        { $inc: { likeCount: -1 } },
      );
    }
    if (scraps.length > 0) {
      await SongRecommendation.updateMany(
        { _id: { $in: scraps }, scrapCount: { $gt: 0 } },
        { $inc: { scrapCount: -1 } },
      );
    }
    return authored.modifiedCount ?? 0;
  });

  await step("formations", () => deleteUserChoreographies(id));
  await step("files", () => deleteUserAssets(id));
  await step("formationAccount", async () => {
    const result = await FormationAccount.updateMany({ manchuiUserId: id }, { $unset: { manchuiUserId: 1 } });
    return result.modifiedCount;
  });
  await step("formationBlocks", async () => (await FormationBlock.deleteMany({ by: id })).deletedCount);
  return done;
}

module.exports = { cleanupDeletedUser, LEFT_MEMBER };
