const express = require("express");
const router = express.Router();
const Team = require("../models/Team");
const Practice = require("../models/Practice");
const User = require("../models/User");
const { resolvePracticeMembers, ensureLeaderInPractice } = require("../utils/practiceMembers");
const {
  isValidDateKey,
  isValidPracticeTime,
  isPastPractice,
  normalizePlace,
  keepTeamMembers,
} = require("../utils/practiceInput");
const { isDbId, findTeam, teamsOf } = require("../utils/teamLookup");
const { getTeamLeaderIds, isTeamLeader } = require("../utils/teamRoles");
const { sendError } = require("../utils/http");
const requireAuth = require("../middleware/requireAuth");

/** 오늘 이후의 연습을 고치고 지우는 것은 곡장 · 부곡장만 (화면과 같게) */
async function isPracticeTeamLeader(practice, userId) {
  const team = await Team.findById(practice.teamId).select("leaderId coLeaderIds");
  return isTeamLeader(team, userId);
}

router.post("/create", requireAuth, async (req, res) => {
  try {
    const { teamId, date, time, members, memberByHour, place, guestNames, pollId } =
      req.body;
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "존재하지 않는 팀입니다." });
    }
    if (!isTeamLeader(team, req.userId)) {
      return res.status(403).json({ message: "곡장·부곡장만 연습을 만들 수 있습니다." });
    }
    if (!isValidDateKey(date) || !isValidPracticeTime(time)) {
      return res.status(400).json({ message: "연습 날짜와 시간을 확인해 주세요." });
    }

    let resolved = keepTeamMembers(
      resolvePracticeMembers({ members, memberByHour }),
      team.members,
    );
    for (const leaderId of getTeamLeaderIds(team)) {
      resolved = ensureLeaderInPractice({
        ...resolved,
        leaderId,
      });
    }

    const practice = new Practice({
      teamId: String(team._id),
      date,
      time,
      members: resolved.members,
      memberByHour: resolved.memberByHour,
      place: normalizePlace(place),
      guestNames: (Array.isArray(guestNames) ? guestNames : [])
        .map((name) => String(name ?? "").trim().slice(0, 20))
        .filter(Boolean)
        .slice(0, 100),
      pollId: pollId ? String(pollId) : null,
    });

    await practice.save();
    res.status(201).json({ message: "연습 생성이 완료되었습니다" });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생하였습니다.");
  }
});

/**
 * 곡장 · 부곡장의 장소 바꾸기. 예전 화면이 같이 보내는 시간 · 참석 명단은 오래된 값일 수 있어 쓰지 않는다.
 * 지난 연습의 장소는 결산 금액이 걸려 있어 임원진만 바꾼다 (POST /api/team/admin/practices/place)
 */
router.post("/edit", requireAuth, async (req, res) => {
  try {
    const { practiceId, prevPlace } = req.body;
    const practice = isDbId(practiceId)
      ? await Practice.findById(practiceId).select("teamId date place placeAssignedBy").lean()
      : null;
    if (!practice) {
      return res.status(404).json({ message: "연습을 찾을 수 없습니다." });
    }
    if (!(await isPracticeTeamLeader(practice, req.userId))) {
      return res.status(403).json({ message: "곡장·부곡장만 연습을 고칠 수 있습니다." });
    }
    if (isPastPractice(practice.date)) {
      return res.status(403).json({ message: "지난 연습의 장소는 임원진이 관리자 화면에서 바꿀 수 있습니다." });
    }

    const place = normalizePlace(req.body.place);
    const currentPlace = normalizePlace(practice.place);
    if (place !== currentPlace) {
      const conflict = () =>
        res.status(409).json({ message: "그 사이 장소가 바뀌었어요. 다시 확인해 주세요." });
      // 화면을 연 뒤 임원진이 배정한 장소를 덮어쓰지 않는다 (예전 화면은 prevPlace 를 안 보낸다)
      if (prevPlace !== undefined && normalizePlace(prevPlace) !== currentPlace) {
        return conflict();
      }
      // 예전 화면은 연 뒤에 바뀐 것을 알 수 없으니, 임원진이 배정한 장소만은 새로 고친 뒤 바꾸게 한다
      if (prevPlace === undefined && practice.placeAssignedBy) {
        return res.status(409).json({ message: "임원진이 정한 장소예요. 화면을 새로 고친 뒤 다시 확인해 주세요." });
      }
      // 팀에서 장소를 바꾸면 임원진 배정 기록은 지운다 (기록 표에 '팀에서 입력'으로 보임)
      const { matchedCount } = await Practice.updateOne(
        { _id: practice._id, place: practice.place ?? null },
        { $set: { place, placeAssignedAt: null, placeAssignedBy: null } },
      );
      if (matchedCount === 0) return conflict();
    }
    res.status(201).json({ message: "연습이 수정되었습니다", place });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생하였습니다.");
  }
});

router.get("/teamPractice/:teamId", requireAuth, async (req, res) => {
  try {
    const team = await findTeam(req.params.teamId);
    if (!team) {
      return res.status(404).json({ message: "존재하지 않는 팀입니다." });
    }
    const teamPractice = await Practice.find({ teamId: String(team._id) })
      .select("-scheduleHoldbacks")
      .lean();
    res.json({ teamPractice });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생하였습니다.");
  }
});

/** 홈: 내가 속한 모든 팀의 연습 */
router.get("/mine", requireAuth, async (req, res) => {
  try {
    const teams = await teamsOf(req.userId).select("_id").lean();
    const practices = await Practice.find({
      teamId: { $in: teams.map((team) => String(team._id)) },
    })
      .select("-scheduleHoldbacks")
      .lean();
    res.json({ practices });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생하였습니다.");
  }
});

/** 팀 연습 일정 공유 페이지용 (로그인 없이): 팀 이름·색, 연습 날짜·시간·장소만 */
router.get("/share/:teamId", async (req, res) => {
  try {
    const { teamId } = req.params;
    if (!/^[a-f0-9]{24}$/i.test(String(teamId))) {
      return res.status(404).json({ message: "존재하지 않는 팀입니다." });
    }
    const team = await Team.findById(teamId).select("name teamColor").lean();
    if (!team) {
      return res.status(404).json({ message: "존재하지 않는 팀입니다." });
    }
    const practices = await Practice.find({ teamId: String(teamId) })
      .select("date time place")
      .lean();
    res.json({
      team: { _id: String(team._id), name: team.name, teamColor: team.teamColor },
      practices: practices.map((practice) => ({
        _id: String(practice._id),
        date: practice.date,
        time: practice.time,
        place: practice.place,
      })),
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생하였습니다.");
  }
});

const isExecutive = (userId) => User.exists({ _id: userId, position: "임원진" });

/** 오늘 이후의 연습은 곡장 · 부곡장이, 지난 연습은 결산 기록이라 임원진만 지운다 */
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const practice = isDbId(req.params.id)
      ? await Practice.findById(req.params.id).select("teamId date").lean()
      : null;
    if (!practice) {
      return res.status(404).json({ message: "없는 연습 입니다." });
    }
    if (isPastPractice(practice.date)) {
      if (!(await isExecutive(req.userId))) {
        return res.status(403).json({ message: "지난 연습은 임원진만 지울 수 있습니다." });
      }
    } else if (!(await isPracticeTeamLeader(practice, req.userId))) {
      return res.status(403).json({ message: "곡장·부곡장만 연습을 지울 수 있습니다." });
    }

    await Practice.findByIdAndDelete(req.params.id);
    res.json({ message: "연습이 삭제되었습니다." });
  } catch (error) {
    sendError(res, error, "서버 에러 발생");
  }
});

module.exports = router;
