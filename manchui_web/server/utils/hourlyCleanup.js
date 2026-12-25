const mongoose = require("mongoose");
const { purgeExpired } = require("./formation/trash");
const { sweepUnusedAssets } = require("./teamAssets");

const HOUR_MS = 60 * 60 * 1000;

/** 한 시간마다: 보관 기간이 지난 대형을 완전히 지우고, 쓰이지 않는 파일을 치운다 */
function startHourlyCleanup() {
  const timer = setInterval(() => {
    if (mongoose.connection.readyState !== 1) return;
    purgeExpired().catch((err) => console.error("formation trash purge failed:", err?.message));
    sweepUnusedAssets().catch((err) => console.error("asset sweep failed:", err?.message));
  }, HOUR_MS);
  timer.unref?.();
}

module.exports = { startHourlyCleanup };
