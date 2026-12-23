const jwt = require("jsonwebtoken");

/**
 * 잠깐 쓰는 서명 토큰. 용도(purpose)가 다르면 읽지 않아서, 다른 데서 받은 토큰을 가져와 쓸 수 없다.
 * 로그인 토큰(type: access)과는 비밀키도 다르다.
 */
const secret = () => process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

function signFor(purpose, data, expiresIn) {
  return jwt.sign({ ...data, purpose }, secret(), { expiresIn });
}

/** 기간이 지났거나 용도가 다르면 null */
function readFor(purpose, token) {
  if (typeof token !== "string" || !token) return null;
  try {
    const decoded = jwt.verify(token, secret(), { algorithms: ["HS256"] });
    return decoded.purpose === purpose ? decoded : null;
  } catch {
    return null;
  }
}

module.exports = { signFor, readFor };
