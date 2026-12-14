const { randomInt } = require("node:crypto");

const MAX_NAME = 40;
const MAX_LABEL = 60;
const MAX_ROWS = 500;

/** 참여 횟수 → 추첨 가중치 (maxEntries 번까지만 인정) */
function participationWeight(entries, maxEntries = 3) {
  const n = Math.max(1, Math.floor(Number(entries) || 1));
  const cap = Math.max(1, Math.floor(Number(maxEntries) || 1));
  return Math.min(n, cap);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickWeightedIndex(pool, maxEntries) {
  const weights = pool.map((p) => participationWeight(p.entries, maxEntries));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = randomInt(total);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return pool.length - 1;
}

function normalizePrizes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ROWS)
    .map((p) => ({
      label: String(p?.label ?? "").trim().slice(0, MAX_LABEL),
      winnerCount: Math.min(999, Math.max(0, Math.floor(Number(p?.winnerCount) || 0))),
    }))
    .filter((p) => p.label.length > 0);
}

/** 이름이 같으면 한 사람으로 합친다 (참여 횟수 더하기) */
function normalizeParticipants(raw) {
  if (!Array.isArray(raw)) return [];
  const merged = new Map();
  for (const p of raw.slice(0, MAX_ROWS * 4)) {
    const name = String(p?.name ?? "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME);
    if (!name) continue;
    const entries = Math.min(999, Math.max(1, Math.floor(Number(p?.entries) || 1)));
    merged.set(name, Math.min(999, (merged.get(name) ?? 0) + entries));
  }
  return [...merged].slice(0, MAX_ROWS).map(([name, entries]) => ({ name, entries }));
}

/** 당첨 인원 합계 */
const winnerTotal = (prizes) => prizes.reduce((sum, p) => sum + Math.max(0, Math.floor(Number(p.winnerCount) || 0)), 0);

/** 추첨할 수 없으면 이유, 되면 "" */
function drawProblem(prizes, participants) {
  const total = winnerTotal(prizes);
  if (total <= 0) return "당첨 인원이 있는 상품을 1개 이상 넣어 주세요.";
  if (!participants.length) return "참여자를 넣어 주세요.";
  if (participants.length < total) return `참여자(${participants.length}명)가 당첨 인원(${total}명)보다 적어요.`;
  return "";
}

/**
 * 가중치로 당첨자를 뽑고(한 사람은 한 번만), 상품은 무작위로 1인 1개씩.
 * @returns {{ name: string, entries: number, prize: string }[]}
 */
function runLotteryDraw(prizes, participants, maxEntries = 3) {
  const problem = drawProblem(prizes, participants);
  if (problem) {
    const error = new Error(problem);
    error.status = 400;
    throw error;
  }
  const pool = participants.map((p) => ({ name: p.name, entries: p.entries }));
  const winners = [];
  for (let i = 0, total = winnerTotal(prizes); i < total; i++) {
    const idx = pickWeightedIndex(pool, maxEntries);
    winners.push(pool[idx]);
    pool.splice(idx, 1);
  }
  const slots = shuffle(prizes.flatMap((prize) => Array.from({ length: Math.max(0, Math.floor(prize.winnerCount)) }, () => prize.label)));
  return winners.map((w, i) => ({ name: w.name, entries: w.entries, prize: slots[i] }));
}

/** 당첨 목록 이름 가나다순 */
function sortResultsByNameKo(results) {
  return [...results].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ko"));
}

module.exports = {
  participationWeight,
  normalizePrizes,
  normalizeParticipants,
  winnerTotal,
  drawProblem,
  runLotteryDraw,
  sortResultsByNameKo,
};
