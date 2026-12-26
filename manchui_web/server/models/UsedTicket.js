const mongoose = require("mongoose");

/** 이미 쓴 한 번짜리 표. _id 가 겹치면 저장되지 않는 것으로 두 번째 사용을 막는다 */
const usedTicketSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  /** 표가 끝나는 시각. 그 뒤에는 표 자체가 거절되므로 기록도 지운다 */
  expiresAt: { type: Date, required: true },
});

usedTicketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const UsedTicket = mongoose.model("UsedTicket", usedTicketSchema);
module.exports = UsedTicket;
