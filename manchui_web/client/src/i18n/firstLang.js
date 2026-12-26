import { LANGS, pickLang } from "../pages/ClubRoom/Team/Formation/model/i18n.js";

const known = (code) => LANGS.find((one) => one.code === code)?.code;

/**
 * 처음 보일 말: 주소의 ?lang= > 골라 둔 말 > 브라우저의 말.
 * 검색 로봇은 영어라고 알려 오지만, 검색에는 한국어 화면이 나와야 한다
 */
export function firstLang({ search, saved, languages, userAgent }) {
  const chosen = known(new URLSearchParams(search).get("lang")) ?? known(saved);
  if (chosen) return chosen;
  return /bot|crawl|spider|yeti/i.test(userAgent) ? "ko" : pickLang(languages);
}
