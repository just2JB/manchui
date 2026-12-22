const express = require("express");
const Studio = require("../models/Studio");
const requireExecutive = require("../middleware/requireExecutive");
const { naverBooking } = require("../services/naverBookingClient");
const { NaverBookingError, parseBookingUrl, buildBookingUrl } = require("../utils/naverBooking");
const { STUDIO_PRESETS } = require("../utils/studioPresets");
const { isRangeFree, findOtherTimes, splitByCapacity, compareRooms, mergeRooms } = require("../utils/roomFinder");

const router = express.Router();
router.use(requireExecutive);

const MAX_ROOMS = 60;
const text = (value, max) => String(value ?? "").trim().slice(0, max);
const isId = (value) => /^[a-f0-9]{24}$/i.test(String(value));

function whole(value, max) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
}

function toStudio(doc) {
  const linked = Boolean(doc.businessId);
  return {
    _id: String(doc._id),
    name: doc.name,
    shortName: doc.shortName,
    linked,
    bookingUrl: buildBookingUrl(doc),
    syncedAt: doc.syncedAt,
    rooms: doc.rooms.map(({ name, bizItemId, capacity, hourlyRate, note, enabled }) => ({
      name,
      bizItemId,
      capacity,
      hourlyRate,
      note,
      enabled,
    })),
  };
}

/** 화면에서 온 값 → 저장할 값. 문제가 있으면 { error } */
function readStudioInput(body) {
  const name = text(body?.name, 40);
  const shortName = text(body?.shortName, 20) || name.slice(0, 20);
  if (!name) return { error: "연습실 이름을 입력해 주세요." };

  const rawUrl = text(body?.bookingUrl, 500);
  const link = rawUrl ? parseBookingUrl(rawUrl) : null;
  if (rawUrl && !link) {
    return {
      error:
        "네이버 예약 페이지 주소가 아니에요. 예약 화면을 연 뒤 주소창의 booking.naver.com/booking/… 주소를 넣어 주세요.",
    };
  }
  const rooms = (Array.isArray(body?.rooms) ? body.rooms : [])
    .slice(0, MAX_ROOMS)
    .map((room) => ({
      name: text(room?.name, 40),
      bizItemId: /^\d{1,12}$/.test(String(room?.bizItemId ?? "")) ? String(room.bizItemId) : null,
      capacity: whole(room?.capacity, 500) || null,
      hourlyRate: whole(room?.hourlyRate, 1_000_000),
      note: text(room?.note, 60),
      enabled: room?.enabled !== false,
    }))
    .filter((room) => room.name);
  return {
    value: {
      name,
      shortName,
      businessId: link?.businessId ?? null,
      businessTypeId: link?.businessTypeId ?? null,
      rooms,
    },
  };
}

function fail(res, error) {
  if (error instanceof NaverBookingError) {
    return res.status(502).json({ message: error.message, kind: error.kind });
  }
  if (error?.code === 11000) return res.status(409).json({ message: "같은 이름의 연습실이 있어요." });
  console.error("studio:", error);
  return res.status(500).json({ message: "서버 오류가 발생했습니다." });
}

router.param("id", (req, res, next, id) =>
  isId(id) ? next() : res.status(404).json({ message: "연습실을 찾을 수 없습니다." }),
);

router.get("/", async (req, res) => {
  try {
    const studios = await Studio.find().sort({ name: 1 }).lean();
    res.json({ studios: studios.map(toStudio) });
  } catch (error) {
    fail(res, error);
  }
});

/** 예시(이젠스튜디오 두 지점) 넣기. 이미 있는 이름은 건드리지 않는다 */
router.post("/presets", async (req, res) => {
  try {
    await Studio.bulkWrite(
      STUDIO_PRESETS.map((preset) => ({
        updateOne: { filter: { name: preset.name }, update: { $setOnInsert: preset }, upsert: true },
      })),
    ).catch((error) => {
      // 두 사람이 같이 눌러 다른 쪽이 먼저 넣었다: 넣으려던 것은 이미 있다
      if (error?.code !== 11000) throw error;
    });
    const studios = await Studio.find().sort({ name: 1 }).lean();
    res.json({ studios: studios.map(toStudio) });
  } catch (error) {
    fail(res, error);
  }
});

router.post("/", async (req, res) => {
  try {
    const { value, error } = readStudioInput(req.body);
    if (error) return res.status(400).json({ message: error });
    res.status(201).json({ studio: toStudio(await Studio.create(value)) });
  } catch (error) {
    fail(res, error);
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { value, error } = readStudioInput(req.body);
    if (error) return res.status(400).json({ message: error });
    const studio = await Studio.findById(req.params.id);
    if (!studio) return res.status(404).json({ message: "연습실을 찾을 수 없습니다." });
    // 다른 업체 주소로 바꾸면 예전 방 번호는 맞지 않는다
    if (studio.businessId !== value.businessId || studio.businessTypeId !== value.businessTypeId) {
      value.rooms = value.rooms.map((room) => ({ ...room, bizItemId: null }));
      value.syncedAt = null;
    }
    studio.set(value);
    await studio.save();
    res.json({ studio: toStudio(studio) });
  } catch (error) {
    fail(res, error);
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await Studio.findByIdAndDelete(req.params.id);
    res.json({ message: "연습실을 지웠어요." });
  } catch (error) {
    fail(res, error);
  }
});

/** 네이버 예약에서 방 목록을 받아 이어 붙인다 */
router.post("/:id/sync", async (req, res) => {
  try {
    const target = await Studio.findById(req.params.id).lean();
    if (!target) return res.status(404).json({ message: "연습실을 찾을 수 없습니다." });
    if (!target.businessId) return res.status(400).json({ message: "네이버 예약 주소를 먼저 저장해 주세요." });
    const items = await naverBooking.fetchRooms(target);
    // 네이버를 기다리는 동안 다른 임원진이 고쳤을 수 있어 다시 읽는다
    const studio = await Studio.findById(req.params.id);
    if (studio?.businessId !== target.businessId || studio?.businessTypeId !== target.businessTypeId) {
      return res.status(409).json({ message: "그사이 연습실 정보가 바뀌었어요. 새로 고친 뒤 다시 시도해 주세요." });
    }
    studio.rooms = mergeRooms(toStudio(studio).rooms, items).slice(0, MAX_ROOMS);
    studio.syncedAt = new Date();
    await studio.save();
    res.json({ studio: toStudio(studio), found: items.length });
  } catch (error) {
    fail(res, error);
  }
});

/** 한국 시간 기준 오늘 날짜와 지금 시(hour) */
function koreaNow() {
  const [date, time] = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split("T");
  return { date, hour: Number(time.slice(0, 2)) };
}

async function checkRoom({ studio, room }, { date, startHour, endHour, earliestHour }) {
  const result = {
    place: `${studio.shortName} ${room.name}`.slice(0, 40),
    studio: studio.name,
    room: room.name,
    note: room.note,
    capacity: room.capacity,
    hourlyRate: room.hourlyRate,
    totalCost: room.hourlyRate * (endHour - startHour),
    bookingUrl: buildBookingUrl(studio, room.bizItemId),
    otherTimes: [],
  };
  if (!studio.businessId || !room.bizItemId) return { ...result, status: "unlinked" };
  try {
    const slots = await naverBooking.fetchSchedule(studio, room.bizItemId, date);
    if (isRangeFree(slots, startHour * 60, endHour * 60)) return { ...result, status: "free" };
    return {
      ...result,
      status: "busy",
      otherTimes: findOtherTimes(slots, { startHour, endHour, earliestHour }),
    };
  } catch (error) {
    if (!(error instanceof NaverBookingError)) throw error;
    return { ...result, status: "unknown", reason: error.message };
  }
}

/** 날짜 · 시간 · 인원으로 방 찾기 */
router.post("/find", async (req, res) => {
  try {
    const date = String(req.body?.date ?? "");
    const startHour = Number(req.body?.startHour);
    const endHour = Number(req.body?.endHour);
    const people = whole(req.body?.people, 500);
    const now = koreaNow();
    // 2026-02-30 처럼 없는 날짜는 Date 가 다음 달로 넘겨 읽으므로, 되돌려 같은지 본다
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      return res.status(400).json({ message: "날짜를 확인해 주세요." });
    }
    if (![startHour, endHour].every(Number.isInteger) || startHour < 0 || endHour > 24 || startHour >= endHour) {
      return res.status(400).json({ message: "시간을 확인해 주세요." });
    }
    if (!people) return res.status(400).json({ message: "인원을 확인해 주세요." });
    if (date < now.date) return res.status(400).json({ message: "지난 날짜는 찾을 수 없어요." });

    const studios = await Studio.find().lean();
    const { fit, tooSmall } = splitByCapacity(studios, people);
    const earliestHour = date === now.date ? now.hour + 1 : 0;
    const rooms = await Promise.all(
      fit.map((entry) => checkRoom(entry, { date, startHour, endHour, earliestHour })),
    );
    res.json({
      rooms: rooms.sort(compareRooms),
      tooSmall,
      studioCount: studios.length,
      checkedAt: new Date(),
    });
  } catch (error) {
    fail(res, error);
  }
});

module.exports = router;
