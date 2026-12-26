const UsedTicket = require("../models/UsedTicket");

const DUPLICATE_KEY = 11000;

/**
 * 한 번짜리 표를 쓴다 → 이번이 처음인지. 같은 표가 동시에 두 번 와도 하나만 true 다.
 * ticket: 서명을 확인한 표 { nonce: 표마다 다른 값, exp: 끝나는 시각(초) }
 */
async function spendTicket({ nonce, exp }) {
  try {
    await UsedTicket.create({ _id: nonce, expiresAt: new Date(exp * 1000) });
    return true;
  } catch (error) {
    if (error?.code === DUPLICATE_KEY) return false;
    throw error;
  }
}

module.exports = { spendTicket };
