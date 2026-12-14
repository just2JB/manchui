const express = require("express");
const mongoose = require("mongoose");
const LotteryRound = require("../models/LotteryRound");
const LotteryConfig = require("../models/LotteryConfig");
const requireExecutive = require("../middleware/requireExecutive");
const {
  normalizePrizes,
  normalizeParticipants,
  winnerTotal,
  runLotteryDraw,
  sortResultsByNameKo,
} = require("../utils/lotteryDraw");

/**
 * 상품 추첨 (임원진) — 회차마다 상품 · 참여자 · 결과를 따로 보관
 *  GET    /api/lottery/rounds            회차 목록 (최근 날짜부터)
 *  POST   /api/lottery/rounds            새 회차 { title?, date?, copyFrom? } — 상품 · 인정 횟수는 이전 회차에서 가져옴
 *  GET    /api/lottery/rounds/:id        회차 전체
 *  PUT    /api/lottery/rounds/:id        회차 고치기 { title?, date?, note?, maxEntries?, prizes?, participants? }
 *  DELETE /api/lottery/rounds/:id        회차 지우기
 *  POST   /api/lottery/rounds/:id/draw   저장된 상품 · 참여자로 추첨 (다시 누르면 다시 뽑음)
 *  DELETE /api/lottery/rounds/:id/draw   결과만 지우기
 */
const router = express.Router();
router.use(requireExecutive);

const isId = (id) => mongoose.Types.ObjectId.isValid(id);
const isDateKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));
const seoulDateKey = (date = new Date()) => new Date(date).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const clean = (value, max) => String(value ?? "").trim().slice(0, max);

const summary = (round) => ({
  _id: round._id,
  title: round.title,
  date: round.date,
  prizeCount: round.prizes.length,
  participantCount: round.participants.length,
  winnerTotal: winnerTotal(round.prizes),
  drawnAt: round.draw?.results?.length ? round.draw.drawnAt : null,
  updatedAt: round.updatedAt,
});

const full = (round) => ({
  _id: round._id,
  title: round.title,
  date: round.date,
  note: round.note,
  maxEntries: round.maxEntries,
  prizes: round.prizes.map(({ label, winnerCount }) => ({ label, winnerCount })),
  participants: round.participants.map(({ name, entries }) => ({ name, entries })),
  draw: round.draw?.results?.length
    ? {
        drawnAt: round.draw.drawnAt,
        results: round.draw.results.map(({ name, entries, prize }) => ({ name, entries, prize })),
      }
    : null,
  updatedAt: round.updatedAt,
});

/** 예전 한 벌짜리 설정(LotteryConfig)이 있으면 처음 한 번 '이전 추첨' 회차로 옮긴다 (두 요청이 겹쳐도 한 번만) */
async function migrateLegacy() {
  if (await LotteryRound.exists({})) return;
  const legacy = await LotteryConfig.findOneAndUpdate(
    { migratedAt: { $exists: false } },
    { $set: { migratedAt: new Date() } },
    { returnDocument: "before" },
  ).lean();
  if (!legacy) return;
  const prizes = normalizePrizes(legacy.prizes);
  const participants = normalizeParticipants(legacy.participants);
  const results = legacy.lastDraw?.results ?? [];
  if (!prizes.length && !participants.length && !results.length) return;
  await LotteryRound.create({
    title: "이전 추첨",
    date: legacy.lastDraw?.drawnAt ? seoulDateKey(legacy.lastDraw.drawnAt) : "",
    prizes,
    participants,
    draw: results.length
      ? { drawnAt: legacy.lastDraw.drawnAt, results: results.map(({ name, entries, prize }) => ({ name, entries, prize })) }
      : undefined,
  });
}

const findRound = async (req, res) => {
  if (!isId(req.params.id)) {
    res.status(404).json({ message: "회차를 찾을 수 없어요." });
    return null;
  }
  const round = await LotteryRound.findById(req.params.id);
  if (!round) res.status(404).json({ message: "회차를 찾을 수 없어요." });
  return round;
};

router.get("/rounds", async (req, res) => {
  try {
    await migrateLegacy();
    const rounds = await LotteryRound.find({}).sort({ date: -1, createdAt: -1 }).limit(200);
    res.json({ rounds: rounds.map(summary) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "회차 목록을 불러오지 못했어요." });
  }
});

router.post("/rounds", async (req, res) => {
  try {
    const copyFrom = req.body?.copyFrom;
    const from = isId(copyFrom)
      ? await LotteryRound.findById(copyFrom)
      : await LotteryRound.findOne({}).sort({ createdAt: -1 });
    const round = await LotteryRound.create({
      title: clean(req.body?.title, 60) || "새 회차",
      date: isDateKey(req.body?.date) ? req.body.date : seoulDateKey(),
      note: from?.note ?? "",
      maxEntries: from?.maxEntries ?? 3,
      prizes: from ? normalizePrizes(from.prizes) : [],
      participants: [],
    });
    res.status(201).json(full(round));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "회차를 만들지 못했어요." });
  }
});

router.get("/rounds/:id", async (req, res) => {
  try {
    const round = await findRound(req, res);
    if (round) res.json(full(round));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "회차를 불러오지 못했어요." });
  }
});

router.put("/rounds/:id", async (req, res) => {
  try {
    const round = await findRound(req, res);
    if (!round) return;
    const body = req.body ?? {};
    if (body.title !== undefined) round.title = clean(body.title, 60) || "이름 없는 회차";
    if (body.date !== undefined) round.date = isDateKey(body.date) ? body.date : "";
    if (body.note !== undefined) round.note = clean(body.note, 500);
    if (body.maxEntries !== undefined) round.maxEntries = Math.min(99, Math.max(1, Math.floor(Number(body.maxEntries) || 1)));
    if (body.prizes !== undefined) round.prizes = normalizePrizes(body.prizes);
    if (body.participants !== undefined) round.participants = normalizeParticipants(body.participants);
    await round.save();
    res.json(full(round));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "저장하지 못했어요." });
  }
});

router.delete("/rounds/:id", async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "회차를 찾을 수 없어요." });
    await LotteryRound.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "회차를 지우지 못했어요." });
  }
});

router.post("/rounds/:id/draw", async (req, res) => {
  try {
    const round = await findRound(req, res);
    if (!round) return;
    const prizes = normalizePrizes(round.prizes);
    const participants = normalizeParticipants(round.participants);
    const results = sortResultsByNameKo(runLotteryDraw(prizes, participants, round.maxEntries));
    round.draw = { drawnAt: new Date(), results };
    await round.save();
    res.json(full(round));
  } catch (e) {
    if (e.status === 400) return res.status(400).json({ message: e.message });
    console.error(e);
    res.status(500).json({ message: "추첨하지 못했어요." });
  }
});

router.delete("/rounds/:id/draw", async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "회차를 찾을 수 없어요." });
    const round = await LotteryRound.findByIdAndUpdate(req.params.id, { $unset: { draw: 1 } }, { returnDocument: "after" });
    if (!round) return res.status(404).json({ message: "회차를 찾을 수 없어요." });
    res.json(full(round));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "결과를 지우지 못했어요." });
  }
});

module.exports = router;
