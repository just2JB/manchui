/** 이름 · 아이디 길이. 팀 · 예약 · 결산 화면에 그대로 나온다 */
const MAX_PROFILE_LENGTH = 50;
const PROFILE_TOO_LONG = `이름과 아이디는 ${MAX_PROFILE_LENGTH}자까지 쓸 수 있습니다.`;

/** 글자가 아닌 값({"$ne": null} 같은 객체 포함)은 빈 글자로 */
function asString(value) {
  return typeof value === "string" ? value : "";
}

function isProfileTooLong(...values) {
  return values.some((value) => value.length > MAX_PROFILE_LENGTH);
}

module.exports = { PROFILE_TOO_LONG, asString, isProfileTooLong };
