const mongoose = require("mongoose");

/**
 * 상품 추첨 회차: 행사마다 상품 · 참여자 · 결과를 따로 보관한다 (새 추첨이 이전 회차를 덮어쓰지 않게).
 * maxEntries: 참여 횟수를 몇 번까지 가중치로 인정할지 (예: 3 → 3번 넘게 참여해도 3)
 */
const roundSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: "" },
    date: { type: String, default: "" },
    note: { type: String, default: "" },
    maxEntries: { type: Number, min: 1, max: 99, default: 3 },
    prizes: {
      type: [
        {
          _id: false,
          label: { type: String, trim: true, required: true },
          winnerCount: { type: Number, min: 0, default: 1 },
        },
      ],
      default: [],
    },
    participants: {
      type: [
        {
          _id: false,
          name: { type: String, trim: true, required: true },
          entries: { type: Number, min: 1, default: 1 },
        },
      ],
      default: [],
    },
    draw: {
      drawnAt: Date,
      results: {
        type: [{ _id: false, name: String, entries: Number, prize: String }],
        default: undefined,
      },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("LotteryRound", roundSchema);
