/** 이메일 주소의 최대 길이 (RFC 5321). 아래 정규식은 길이의 제곱만큼 걸려서, 더 긴 값을 넣으면 서버가 몇 초씩 멈춘다 */
const MAX_EMAIL_LENGTH = 254;

function normalizeEmail(email) {
  return (email || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return email.length <= MAX_EMAIL_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { normalizeEmail, isValidEmail };
