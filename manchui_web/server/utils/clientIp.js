const crypto = require("crypto");
const { isIP } = require("net");

/**
 * 요청을 보낸 사람의 IP. 요청 횟수 제한이 사람을 구분할 때 쓴다.
 *
 * 서버로 오는 길은 둘이고, 거치는 곳마다 x-forwarded-for 뒤에 주소를 덧붙인다.
 *   사이트로:         방문자, Vercel, Cloudflare, Render 내부
 *   서버 주소로 바로: (지어낸 주소,) 방문자, Cloudflare, Render 내부
 * 길마다 개수가 달라 express 의 trust proxy 숫자로는 맞출 수 없다. 작으면 요청마다 바뀌는 프록시 주소가 나와
 * 횟수가 쌓이지 않고, 크면 지어낸 주소가 통한다. 그래서 어느 길로 왔는지부터 가린다.
 */

/**
 * Vercel 을 거쳤는지. client/vercel.json 이 /api 요청에 ORIGIN_SECRET 을 붙여 보낸다.
 * 서버에 ORIGIN_SECRET 이 없으면 가릴 수 없어 모두 거친 것으로 본다 (이때는 지어낸 주소가 통한다)
 */
function viaVercel(req, secret) {
  const want = Buffer.from((secret || "").trim());
  if (want.length === 0) return true;
  const got = Buffer.from(req.get("x-origin-secret") || "");
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

function clientIp(req, secret = process.env.ORIGIN_SECRET) {
  // Vercel 은 방문자가 보낸 x-forwarded-for 를 지우고 새로 쓴다. cf-connecting-ip 는 밖에서 넣어 보내면 Cloudflare 가 막는다
  const ip = viaVercel(req, secret)
    ? (req.get("x-forwarded-for") || "").split(",")[0].trim()
    : req.get("cf-connecting-ip") || "";
  return isIP(ip) ? ip : req.ip;
}

module.exports = { clientIp };
