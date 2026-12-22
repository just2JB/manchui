const { getAccessToken } = require("../utils/getToken");
const { verifyAccessToken } = require("../utils/tokens");
const User = require("../models/User");

/**
 * JWT로 인증하고, position이 "임원진"인 사용자만 통과.
 * req.adminUserId 에 ObjectId 설정.
 */
async function requireExecutive(req, res, next) {
  const token = getAccessToken(req);
  if (!token) {
    return res.status(401).json({ message: "로그인이 필요합니다." });
  }
  let userId;
  try {
    userId = verifyAccessToken(token).userId;
  } catch (_) {
    return res.status(401).json({ message: "유효하지 않은 토큰입니다." });
  }
  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({ message: "사용자를 찾을 수 없습니다." });
    }
    if (user.position !== "임원진") {
      return res.status(403).json({ message: "임원진만 접근할 수 있습니다." });
    }
    req.adminUserId = user._id;
  } catch (e) {
    // DB 문제는 로그인 만료(401)가 아니다
    console.error("requireExecutive:", e?.message);
    return res.status(503).json({ message: "서버에 잠시 문제가 있습니다. 잠시 후 다시 시도해 주세요." });
  }
  next();
}

module.exports = requireExecutive;
