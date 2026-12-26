const { inLang } = require("../utils/formation/english");

/**
 * 대형 서비스가 부른 API 의 안내문(message)을 보는 사람의 말로 보낸다.
 * 앱과 대형 웹은 화면이 한국어가 아닐 때만 X-Formation-Lang 을 붙인다. 동아리방에서 부르면 붙지 않아 늘 한국어다.
 */
function formationLang(req, res, next) {
  const lang = req.get("X-Formation-Lang");
  if (lang) {
    const { json } = res;
    res.json = (body) =>
      json.call(res, typeof body?.message === "string" ? { ...body, message: inLang(lang, body.message) } : body);
  }
  next();
}

module.exports = formationLang;
