const mongoose = require("mongoose");

/**
 * 예전 상품 추첨 설정 (회차 없이 한 벌). 이제는 LotteryRound 로 옮겨 쓰고, 처음 한 번 '이전 추첨' 회차로 옮길 때만 읽는다.
 */
const lotteryConfigSchema = new mongoose.Schema({
  prizes: [{ label: String, winnerCount: Number }],
  participants: [{ name: String, entries: Number }],
  lastDraw: {
    drawnAt: Date,
    results: [{ name: String, entries: Number, prize: String }],
  },
  migratedAt: Date,
});

module.exports = mongoose.model("LotteryConfig", lotteryConfigSchema);
