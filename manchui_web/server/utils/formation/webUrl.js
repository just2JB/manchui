const trimmed = (value) => (value || "").trim().replace(/\/$/, "");

/** 동아리방이 있는 사이트. 적지 않았으면 빈 글자 */
const clubUrl = (env = process.env) => trimmed(env.CLIENT_URL);

/** 따로 떼어 낸 대형 웹의 주소. 아직 옮기지 않았으면 빈 글자 */
const ownWebUrl = (env = process.env) => trimmed(env.FORMATION_WEB_URL);

/** 대형 화면의 주소. 옮기기 전에는 동아리방 사이트 안의 /formation 이다 */
function formationUrl(path, env = process.env) {
  const club = clubUrl(env);
  const base = ownWebUrl(env) || (club && `${club}/formation`);
  return base && base + path;
}

module.exports = { clubUrl, ownWebUrl, formationUrl };
