const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Team = require("../models/Team");
const Practice = require("../models/Practice");
const Setting = require("../models/Setting");
const Studio = require("../models/Studio");
const requireExecutive = require("../middleware/requireExecutive");
const requireAuth = require("../middleware/requireAuth");
const {
  deleteTeamCompletely,
  repairTeamMembers,
  ghostMemberIds,
  dropFromUpcomingPractices,
} = require("../utils/teamCleanup");
const { planTeamAfterRemoval, applyTeamPlan } = require("../utils/teamHandover");
const { avatarVersionOf } = require("../utils/avatarFiles");
const { findTeam, teamsOf } = require("../utils/teamLookup");
const {
  newInviteCode,
  inviteCodeOf,
  renewInviteCode,
  isInviteValid,
  joinWithInvite,
} = require("../utils/teamInvite");
const { placeName } = require("../utils/studioRooms");
const { sendError } = require("../utils/http");
const {
  DB_ID_RE,
  readPracticeIds,
  bulkCounts,
  parsePracticePeriod,
  periodFilter,
  isInPeriod,
  countUnsetUpcoming,
} = require("../utils/adminPractices");
const { todayKeyKst } = require("../utils/scheduleDate");

/** 팀원 정보로 내려보낼 필드 (이메일·카카오 ID 등은 빼고) */
const PUBLIC_MEMBER_FIELDS = "username Identification position avatarKey";

function isTeamMember(team, userId) {
  if (!team || !userId) return false;
  return (team.members || []).some((member) => String(member) === String(userId));
}
const { buildAdminTeamSummaries, getTeamCreatedAt } = require("../utils/teamActivity");
const {
  isMainTeamLeader,
  isCoTeamLeader,
  isTeamLeader,
  normalizeCoLeaderIds,
  removeMemberFromCoLeaders,
} = require("../utils/teamRoles");


router.get("/admin/list", requireExecutive, async (req, res) => {
  try {
    const [teams, practices] = await Promise.all([
      Team.find().lean(),
      Practice.find().lean(),
    ]);

    const memberIds = new Set();
    for (const team of teams) {
      for (const memberId of Array.isArray(team.members) ? team.members : []) {
        memberIds.add(String(memberId));
      }
      if (team.leaderId) memberIds.add(String(team.leaderId));
    }

    // 곡장 이름(없으면 이메일)만 쓴다. 응답에는 이름만 나간다
    const users = await User.find({ _id: { $in: [...memberIds] } })
      .select("username Identification email")
      .lean();
    const payload = buildAdminTeamSummaries(teams, practices, users);

    res.json({ ...payload, pinnedTeamIds: await loadPinnedTeamIds() });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/**
 * 임원진: 모든 팀의 연습 (장소 배정 · 기록 화면용), 팀 이름·색과 함께.
 * ?from=YYYY-MM-DD&to=YYYY-MM-DD 로 그 기간만 (배정은 오늘부터, 기록은 고른 달).
 * 기간을 주지 않는 예전 화면에는 예전처럼 모든 연습과 자주 쓴 장소 목록을 준다.
 */
router.get("/admin/practices", requireExecutive, async (req, res) => {
  try {
    const { period, error } = parsePracticePeriod(req.query);
    if (error) {
      return res.status(400).json({ message: error });
    }
    const [teams, found] = await Promise.all([
      Team.find().select("name teamColor").lean(),
      Practice.find(period ? periodFilter(period) : {})
        .select(
          "teamId date time place members guestNames placeAssignedAt placeAssignedBy placeCost teamNameSnapshot teamColorSnapshot teamDeletedAt memberCountSnapshot",
        )
        .lean(),
    ]);
    // 예전 모양 날짜는 쿼리로 다 거르지 못해 여기서 한 번 더
    const practices = period ? found.filter((practice) => isInPeriod(practice.date, period)) : found;
    const teamById = new Map(teams.map((team) => [String(team._id), team]));

    res.json({
      practices: practices
        // 팀이 있거나, 팀은 지워졌지만 연습실 기록으로 남긴 연습
        .filter((practice) => teamById.has(String(practice.teamId)) || practice.teamDeletedAt)
        .map((practice) => {
          const team = teamById.get(String(practice.teamId)) ?? {
            name: practice.teamNameSnapshot || "삭제된 팀",
            teamColor: practice.teamColorSnapshot,
          };
          return {
            teamDeleted: !teamById.has(String(practice.teamId)),
            _id: String(practice._id),
            teamId: String(practice.teamId),
            teamName: team.name,
            teamColor: team.teamColor,
            date: practice.date,
            time: practice.time,
            place: practice.place,
            placeAssignedAt: practice.placeAssignedAt ?? null,
            placeAssignedBy: practice.placeAssignedBy ?? null,
            placeCost: typeof practice.placeCost === "number" ? practice.placeCost : null,
            memberCount: practice.teamDeletedAt
              ? practice.memberCountSnapshot ?? 0
              : (Array.isArray(practice.members) ? practice.members.length : 0) +
              (Array.isArray(practice.guestNames) ? practice.guestNames.length : 0),
          };
        }),
      // 자주 쓴 장소는 지금 화면이 쓰지 않는다. 기간 없이 부르는 예전 화면에만
      ...(period ? {} : { places: topPlaces(practices) }),
      teams: teams.map((team) => ({ _id: String(team._id), name: team.name, teamColor: team.teamColor })),
      placeRates: await loadPlaceRates(),
      roomRates: await loadRoomRates(),
      pinnedTeamIds: await loadPinnedTeamIds(),
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/**
 * 임원진 메뉴 숫자: 연습실을 배정하기로 고른 팀의 오늘(한국 날짜) 이후 연습 가운데 연습실 미정 수.
 * 숫자만 쓰는 곳이 연습 목록을 통째로 받지 않게
 */
router.get("/admin/practices/summary", requireExecutive, async (req, res) => {
  try {
    const today = todayKeyKst();
    const teamIds = (await loadPinnedTeamIds()).filter((id) => DB_ID_RE.test(id));
    if (teamIds.length === 0) {
      return res.json({ unsetCount: 0 });
    }
    const [teams, practices] = await Promise.all([
      Team.find({ _id: { $in: teamIds } }).select("_id").lean(),
      // teamId · date 인덱스로 고른 팀의 오늘 이후만
      Practice.find({ teamId: { $in: teamIds }, ...periodFilter({ from: today }) })
        .select("teamId date place teamDeletedAt")
        .lean(),
    ]);
    res.json({
      unsetCount: countUnsetUpcoming(practices, {
        today,
        teamIds: teams.map((team) => String(team._id)),
      }),
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/** 자주 쓴 장소: 받은 연습 기록에서 많이 쓴 순으로 20곳 */
function topPlaces(practices) {
  const placeCount = new Map();
  for (const practice of practices) {
    const place = String(practice.place ?? "").trim();
    if (!place || place === "미확정") continue;
    placeCount.set(place, (placeCount.get(place) ?? 0) + 1);
  }
  return [...placeCount.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
    .slice(0, 20)
    .map(([place, count]) => ({ place, count }));
}

async function loadPinnedTeamIds() {
  const setting = await Setting.findOne().select("pinnedTeamIds").lean();
  return Array.isArray(setting?.pinnedTeamIds) ? setting.pinnedTeamIds.map(String) : [];
}

/** 임원진: 연습실을 배정할 팀 목록 저장 (순서대로) */
router.put("/admin/pins", requireExecutive, async (req, res) => {
  try {
    const ids = [
      ...new Set(
        (Array.isArray(req.body?.teamIds) ? req.body.teamIds : [])
          .map(String)
          .filter((id) => /^[a-f0-9]{24}$/i.test(id)),
      ),
    ].slice(0, 100);
    let setting = await Setting.findOne();
    if (!setting) setting = new Setting({});
    setting.pinnedTeamIds = ids;
    await setting.save();
    res.json({ pinnedTeamIds: ids });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

async function loadPlaceRates() {
  const setting = await Setting.findOne().select("placeRates").lean();
  return Array.isArray(setting?.placeRates) ? setting.placeRates : [];
}

/** 연습실에 등록한 방의 요금. 지난 기록도 계산하게 꺼 둔 방까지 준다 */
async function loadRoomRates() {
  const studios = await Studio.find()
    .select("shortName rooms.name rooms.hourlyRate rooms.tiers rooms.basePeople rooms.extraRate rooms.partnerRate")
    .lean();
  return studios.flatMap((studio) =>
    studio.rooms
      .filter((room) => room.hourlyRate || room.partnerRate || room.tiers?.length)
      .map((room) => ({
        place: placeName(studio, room),
        hourlyRate: room.hourlyRate ?? 0,
        basePeople: room.basePeople ?? null,
        extraRate: room.extraRate ?? 0,
        partnerRate: room.partnerRate ?? 0,
        tiers: (room.tiers ?? []).map(({ people, days, startHour, endHour, hourlyRate }) => ({ people, days, startHour, endHour, hourlyRate })),
      })),
  );
}

/** 임원진: 장소별 시간당 요금 저장 (전체 목록을 통째로 바꾼다) */
router.put("/admin/place-rates", requireExecutive, async (req, res) => {
  try {
    const seen = new Set();
    const rates = (Array.isArray(req.body?.rates) ? req.body.rates : [])
      .map((item) => ({
        place: String(item?.place ?? "").trim().slice(0, 40),
        hourlyRate: Math.max(0, Math.round(Number(item?.hourlyRate) || 0)),
      }))
      .filter((item) => {
        if (!item.place || item.place === "미확정" || seen.has(item.place)) return false;
        seen.add(item.place);
        return true;
      })
      .slice(0, 100);
    let setting = await Setting.findOne();
    if (!setting) setting = new Setting({});
    setting.placeRates = rates;
    await setting.save();
    res.json({ placeRates: rates });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

const MAX_ADMIN_PRACTICE_IDS = 200;

/** 임원진: 연습 금액 직접 정하기 (cost 가 null 이면 다시 자동 계산) */
router.post("/admin/practices/cost", requireExecutive, async (req, res) => {
  try {
    const ids = readPracticeIds(req.body);
    if (ids.length === 0) {
      return res.status(400).json({ message: "연습을 골라 주세요." });
    }
    // 넘치는 것을 몰래 버리지 않는다 (화면은 200건씩 나눠 보낸다)
    if (ids.length > MAX_ADMIN_PRACTICE_IDS) {
      return res.status(400).json({ message: `한 번에 ${MAX_ADMIN_PRACTICE_IDS}건까지 바꿀 수 있어요.` });
    }
    const raw = req.body?.cost;
    const cost =
      raw === null || raw === undefined || raw === ""
        ? null
        : Math.max(0, Math.round(Number(raw) || 0));
    const result = await Practice.updateMany({ _id: { $in: ids } }, { $set: { placeCost: cost } });
    // 찾은 수가 보낸 수보다 적으면 그사이 지워진 연습 (화면이 알려 준다)
    res.json({ placeCost: cost, ...bulkCounts(result) });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/** 임원진: 연습 장소 한 번에 지정 (여러 개 가능). 비우면 미확정 */
router.post("/admin/practices/place", requireExecutive, async (req, res) => {
  try {
    const ids = readPracticeIds(req.body);
    if (ids.length === 0) {
      return res.status(400).json({ message: "연습을 골라 주세요." });
    }
    // 넘치는 것을 몰래 버리지 않는다 (화면은 200건씩 나눠 보낸다)
    if (ids.length > MAX_ADMIN_PRACTICE_IDS) {
      return res.status(400).json({ message: `한 번에 ${MAX_ADMIN_PRACTICE_IDS}건까지 바꿀 수 있어요.` });
    }
    const place = String(req.body?.place ?? "").trim().slice(0, 40) || "미확정";
    const admin = await User.findById(req.adminUserId).select("username").lean();
    // 미정으로 되돌리면 배정 기록도 지운다
    const assigned = place !== "미확정";
    const placeAssignedAt = assigned ? new Date() : null;
    const placeAssignedBy = assigned ? admin?.username ?? null : null;
    const result = await Practice.updateMany(
      { _id: { $in: ids } },
      { $set: { place, placeAssignedAt, placeAssignedBy } },
    );
    // matchedCount: 찾은 연습 (그사이 지워진 것은 빠진다), updatedCount: 그중 값이 바뀐 것 (이미 미정이던 것은 빠진다)
    res.json({
      place,
      placeAssignedAt,
      placeAssignedBy,
      ...bulkCounts(result),
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.get("/admin/:teamId", requireExecutive, async (req, res) => {
  try {
    const teamDoc = await findTeam(req.params.teamId);
    if (!teamDoc) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }

    // 관리자 화면은 이름 · 아이디만 쓴다 (이메일 · 카카오 ID 등은 보내지 않음)
    const ADMIN_MEMBER_FIELDS = "username Identification position";
    const listed = await User.find({
      _id: { $in: Array.isArray(teamDoc.members) ? teamDoc.members : [] },
    })
      .select(ADMIN_MEMBER_FIELDS)
      .lean();
    await repairTeamMembers(
      teamDoc,
      listed.map((member) => String(member._id)),
    ).catch((err) => console.error("team repair:", err?.name));
    const team = teamDoc.toObject();
    const alive = new Set(team.members.map(String));
    const memberDetails = listed.filter((member) => alive.has(String(member._id)));

    const leader = team.leaderId
      ? await User.findById(team.leaderId).select(ADMIN_MEMBER_FIELDS).lean()
      : null;

    const createdAt = getTeamCreatedAt(team);

    res.json({
      team: {
        ...team,
        members: memberDetails,
        leader,
        createdAt: createdAt ? createdAt.toISOString() : null,
      },
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.get("/admin/:teamId/practices", requireExecutive, async (req, res) => {
  try {
    const team = await findTeam(req.params.teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }

    const practices = await Practice.find({
      teamId: String(team._id),
    }).lean();

    practices.sort((a, b) => {
      const aDate = String(a.date ?? "");
      const bDate = String(b.date ?? "");
      if (aDate !== bDate) return aDate.localeCompare(bDate);
      return String(a.time ?? "").localeCompare(String(b.time ?? ""));
    });

    res.json({ practices });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.delete("/admin/:teamId", requireExecutive, async (req, res) => {
  try {
    const { confirmName } = req.body ?? {};
    const team = await findTeam(req.params.teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }

    const expected = String(team.name ?? "").trim();
    const typed = String(confirmName ?? "").trim();
    if (!expected || typed !== expected) {
      return res.status(400).json({
        message: "팀 이름 확인 문자가 일치하지 않습니다.",
      });
    }

    await deleteTeamCompletely(team);

    res.json({ message: "팀이 삭제되었습니다." });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/** 한 사람이 곡장인 팀 수. 팀마다 대형 · 음원을 둘 자리가 새로 생겨서 끝이 있어야 한다 */
const MAX_LED_TEAMS = 30;

router.post("/create", requireAuth, async (req, res) => {
  try {
    const { name, comment, teamColor } = req.body;
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "유저를 찾을 수 없습니다." });
    }
    if ((await Team.countDocuments({ leaderId: String(user._id) })) >= MAX_LED_TEAMS) {
      return res.status(400).json({
        message: `한 사람이 곡장인 팀은 ${MAX_LED_TEAMS}개까지 만들 수 있습니다. 끝난 팀을 삭제한 뒤 다시 시도해 주세요.`,
      });
    }
    const team = new Team({
      name: String(name ?? "").slice(0, 60),
      leaderId: user._id,
      members: [user._id],
      comment: String(comment ?? "").slice(0, 500),
      teamColor: String(teamColor ?? "").slice(0, 30),
    });
    await team.save();
    res.status(201).json({
      message: "팀 생성이 완료되었습니다",
      team,
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생하였습니다.");
  }
});

router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const team = await findTeam(req.params.id);
    if (!team) {
      return res.status(404).json({ message: "없는 팀 입니다." });
    }
    if (!isMainTeamLeader(team, req.userId)) {
      return res.status(403).json({ message: "곡장만 팀을 삭제할 수 있습니다." });
    }
    await deleteTeamCompletely(team);
    res.json({ message: "팀이 삭제되었습니다." });
  } catch (error) {
    sendError(res, error, "서버 에러 발생");
  }
});

/** 초대 링크로 가입: 팀 번호만으로는 들어올 수 없고 링크에 든 초대 값이 맞아야 한다 */
router.post("/join", requireAuth, async (req, res) => {
  try {
    const { teamId, inviteCode } = req.body;
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "유저를 찾을 수 없습니다." });
    }
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    // 401 은 화면에서 로그인 만료로 보고 토큰을 다시 받으니 쓰지 않는다
    const alreadyJoined = () =>
      res.status(409).json({ message: "이미 해당 팀에 가입되어 있습니다." });
    if (team.members.some((member) => String(member) === String(userId))) {
      return alreadyJoined();
    }
    if (await joinWithInvite(team._id, inviteCode, user._id)) {
      return res.status(201).json({ message: "가입 완료되었습니다." });
    }
    // 두 번 눌러 앞 요청이 먼저 넣었으면 값은 맞다
    if (await isInviteValid(team._id, inviteCode)) return alreadyJoined();
    return res.status(403).json({
      message: "지금은 쓸 수 없는 초대 링크입니다. 팀원에게 새 링크를 받아 주세요.",
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.post("/remove-member", requireAuth, async (req, res) => {
  try {
    const { teamId, memberId } = req.body;
    const leaderId = req.userId;
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (!isTeamLeader(team, leaderId)) {
      return res.status(403).json({
        message: "곡장·부곡장만 멤버를 보낼 수 있습니다.",
      });
    }
    if (String(memberId) === String(team.leaderId)) {
      return res.status(400).json({ message: "곡장은 내보낼 수 없습니다." });
    }
    if (
      isCoTeamLeader(team, memberId) &&
      !isMainTeamLeader(team, leaderId)
    ) {
      return res.status(403).json({
        message: "부곡장은 다른 부곡장을 내보낼 수 없습니다.",
      });
    }
    const isMember = team.members.some(
      (member) => String(member) === String(memberId),
    );
    if (!isMember) {
      return res.status(404).json({ message: "해당 멤버를 찾을 수 없습니다." });
    }
    team.members = team.members.filter(
      (member) => String(member) !== String(memberId),
    );
    removeMemberFromCoLeaders(team, memberId);
    // 내보낸 사람이 가지고 있던 링크로 다시 들어오지 못하게
    team.inviteCode = newInviteCode();
    await team.save();
    await dropFromUpcomingPractices(team._id, memberId).catch((err) =>
      console.error("practice cleanup:", err?.name),
    );
    return res.status(201).json({ message: "멤버를 보냈습니다." });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.post("/quit", requireAuth, async (req, res) => {
  try {
    const { teamId } = req.body;
    const userId = req.userId;
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (!isTeamMember(team, userId)) {
      return res.status(403).json({ message: "팀원이 아닙니다." });
    }
    // 곡장이 나가면 부곡장 → 없으면 먼저 들어온 팀원이 곡장. 마지막 한 명이면 팀을 지운다
    const plan = planTeamAfterRemoval(team, [userId, ...(await ghostMemberIds(team))]);
    if (plan.remove) {
      await deleteTeamCompletely(team);
      return res.status(201).json({ message: "마지막 팀원이라 팀도 지웠어요." });
    }
    applyTeamPlan(team, plan);
    await team.save();
    await dropFromUpcomingPractices(team._id, userId).catch((err) =>
      console.error("practice cleanup:", err?.name),
    );
    if (plan.handedTo) {
      const next = await User.findById(plan.handedTo).select("username").lean();
      return res.status(201).json({
        message: `팀에서 나왔어요. 곡장은 ${next?.username || "다른 팀원"} 님에게 넘어갔어요.`,
      });
    }
    return res.status(201).json({ message: "팀에서 나왔어요." });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.post("/edit", requireAuth, async (req, res) => {
  try {
    const { teamId, name, comment, teamColor } = req.body;
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (!isTeamLeader(team, req.userId)) {
      return res.status(403).json({ message: "곡장·부곡장만 수정할 수 있습니다." });
    }
    if (typeof name === "string" && name.trim()) {
      team.name = name.slice(0, 60);
    }
    if (typeof comment === "string" && comment) {
      team.comment = comment.slice(0, 500);
    }
    if (typeof teamColor === "string" && teamColor) {
      team.teamColor = teamColor.slice(0, 30);
    }

    await team.save();
    return res.status(201).json({
      message: "업데이트 되었습니다",
      newRequestSchedules: team.requestSchedules,
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.post("/change-leader", requireAuth, async (req, res) => {
  try {
    const { teamId, userId } = req.body;
    const leaderId = req.userId;
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (String(team.leaderId) !== String(leaderId)) {
      return res.status(403).json({ message: "곡장만 위임할 수 있습니다." });
    }
    if (String(userId) === String(leaderId)) {
      return res.status(400).json({ message: "이미 곡장입니다." });
    }
    const isMember = team.members.some(
      (member) => String(member) === String(userId),
    );
    if (!isMember) {
      return res.status(404).json({ message: "해당 멤버를 찾을 수 없습니다." });
    }
    team.leaderId = userId;
    removeMemberFromCoLeaders(team, userId);
    await team.save();
    return res.status(201).json({
      message: "곡장이 위임되었습니다.",
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});
//change-leader

router.post("/set-co-leader", requireAuth, async (req, res) => {
  try {
    const { teamId, memberId, appoint } = req.body;
    const actorId = req.userId;
    const team = await findTeam(teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (!isMainTeamLeader(team, actorId)) {
      return res.status(403).json({
        message: "곡장만 부곡장을 임명·해임할 수 있습니다.",
      });
    }
    if (String(memberId) === String(team.leaderId)) {
      return res
        .status(400)
        .json({ message: "곡장은 부곡장으로 지정할 수 없습니다." });
    }
    const isMember = team.members.some(
      (member) => String(member) === String(memberId),
    );
    if (!isMember) {
      return res.status(404).json({ message: "해당 멤버를 찾을 수 없습니다." });
    }

    const coLeaderIds = normalizeCoLeaderIds(team);
    const memberKey = String(memberId);

    if (appoint) {
      if (coLeaderIds.includes(memberKey)) {
        return res.status(400).json({ message: "이미 부곡장입니다." });
      }
      team.coLeaderIds = [...coLeaderIds, memberKey];
    } else {
      if (!coLeaderIds.includes(memberKey)) {
        return res.status(400).json({ message: "부곡장이 아닙니다." });
      }
      team.coLeaderIds = coLeaderIds.filter((id) => id !== memberKey);
    }

    await team.save();
    return res.status(201).json({
      message: appoint ? "부곡장으로 임명했습니다." : "부곡장을 해임했습니다.",
      coLeaderIds: team.coLeaderIds,
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.get("/:teamId", requireAuth, async (req, res) => {
  try {
    const team = await findTeam(req.params.teamId);
    if (!team) {
      return res.status(404).json({ message: "팀 찾을 수 없습니다." });
    }
    const memberDetails = await User.find({ _id: { $in: team.members } }).select(
      PUBLIC_MEMBER_FIELDS,
    );
    // 지워진 계정이 팀에 남아 있으면 정리 (곡장이었으면 다음 사람에게 넘김)
    await repairTeamMembers(
      team,
      memberDetails.map((member) => String(member._id)),
    ).catch((err) => console.error("team repair:", err?.name));

    const teamPayload = team.toObject();
    teamPayload.members = memberDetails.map((member) => {
      const { avatarKey, ...rest } = member.toObject();
      return { ...rest, avatarVersion: avatarVersionOf(avatarKey) };
    });
    res.json({ team: teamPayload });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/** 초대 링크에 넣을 값: 팀원만 */
router.get("/:teamId/invite", requireAuth, async (req, res) => {
  try {
    const team = await findTeam(req.params.teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (!isTeamMember(team, req.userId)) {
      return res.status(403).json({ message: "팀원만 초대할 수 있습니다." });
    }
    res.json({ inviteCode: await inviteCodeOf(team._id) });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/** 받은 초대 링크를 지금 쓸 수 있는지 (가입 화면이 단추를 보여 주기 전에 묻는다) */
router.get("/:teamId/invite/:code", requireAuth, async (req, res) => {
  try {
    res.json({ valid: await isInviteValid(req.params.teamId, req.params.code) });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

/** 초대 링크 새로 만들기: 앞서 보낸 링크는 모두 쓸 수 없게 된다 */
router.post("/:teamId/invite/renew", requireAuth, async (req, res) => {
  try {
    const team = await findTeam(req.params.teamId);
    if (!team) {
      return res.status(404).json({ message: "팀을 찾을 수 없습니다." });
    }
    if (!isTeamLeader(team, req.userId)) {
      return res.status(403).json({ message: "곡장·부곡장만 초대 링크를 새로 만들 수 있습니다." });
    }
    res.json({ inviteCode: await renewInviteCode(team._id) });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

router.get("/user/:userId", requireAuth, async (req, res) => {
  try {
    // 본인 팀만
    if (String(req.params.userId) !== String(req.userId)) {
      return res.status(403).json({ message: "본인 팀만 볼 수 있습니다." });
    }
    if (!(await User.exists({ _id: req.userId }))) {
      return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });
    }
    const myTeam = await teamsOf(req.userId);
    const practices = await Practice.find({
      teamId: { $in: myTeam.map((team) => String(team._id)) },
    })
      .select("teamId date")
      .lean();

    // 사흘 전부터 앞으로 연습이 있으면 활동 중. 날짜 모양이 섞여 있어(예전 데이터) 쿼리로 거르지 않는다
    const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const activeTeamIds = new Set(
      practices
        .filter((practice) => new Date(practice.date) >= since)
        .map((practice) => String(practice.teamId)),
    );

    res.json({
      myTeam,
      activeTeam: myTeam
        .map((team) => team._id)
        .filter((id) => activeTeamIds.has(String(id))),
    });
  } catch (error) {
    sendError(res, error, "서버 오류가 발생했습니다.");
  }
});

//팀장이 나가면 팀 삭제 or 팀장 위임 기능은 추후에...
//팀 삭제될 때 그 팀의 연습도 다 삭제해야함
module.exports = router;
