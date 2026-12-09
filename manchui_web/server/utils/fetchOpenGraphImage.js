/**
 * 링크 썸네일 URL 추출.
 * - Spotify: 공식 oEmbed(JSON의 thumbnail_url) — 앨범/트랙/플레이리스트 커버에 가깝게 동작하는 편.
 * - 그 외: HTML og:image / twitter:image (벅스·멜론 등).
 * Instagram 등은 로그인·봇 차단으로 자주 실패할 수 있음.
 */

const dns = require("dns").promises;
const net = require("net");

const MAX_REDIRECTS = 3;

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

/** 사설·루프백·링크로컬(클라우드 메타데이터 169.254.169.254 포함) 등 내부 주소인지 */
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return (
      v === "::" ||
      v === "::1" ||
      v.startsWith("fc") ||
      v.startsWith("fd") ||
      v.startsWith("fe8") ||
      v.startsWith("fe9") ||
      v.startsWith("fea") ||
      v.startsWith("feb") ||
      v.startsWith("ff")
    );
  }
  return true;
}

function hostnameOf(u) {
  return u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
}

/** 형식만 보는 빠른 검사 (썸네일 주소처럼 서버가 직접 받지 않는 값에 사용) */
function isPublicHttpUrl(urlString) {
  try {
    const u = new URL(urlString);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = hostnameOf(u);
    if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) {
      return false;
    }
    if (net.isIP(h) && isPrivateIp(h)) return false;
    return true;
  } catch {
    return false;
  }
}

/** 서버가 실제로 요청을 보내기 전: DNS 로 풀린 주소까지 모두 공인 주소인지 확인 */
async function resolvesToPublicHost(urlString) {
  if (!isPublicHttpUrl(urlString)) return false;
  const h = hostnameOf(new URL(urlString));
  if (net.isIP(h)) return !isPrivateIp(h);
  try {
    const addrs = await dns.lookup(h, { all: true, verbatim: true });
    return addrs.length > 0 && addrs.every((a) => !isPrivateIp(a.address));
  } catch {
    return false;
  }
}

/** 리디렉션을 직접 따라가며 매번 주소를 다시 검사한다 */
async function fetchPublic(urlString, init) {
  let current = urlString;
  for (let i = 0; i <= MAX_REDIRECTS; i += 1) {
    if (!(await resolvesToPublicHost(current))) return null;
    const res = await fetch(current, { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return null;
      current = new URL(location, current).href;
      continue;
    }
    return { res, finalUrl: current };
  }
  return null;
}

function extractOgImage(html) {
  if (!html || typeof html !== "string") return null;
  const patterns = [
    /<meta[^>]*property=["']og:image(?::url)?["'][^>]*content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image(?::url)?["'][^>]*>/i,
    /<meta[^>]*name=["']twitter:image(?::src)?["'][^>]*content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']twitter:image(?::src)?["'][^>]*>/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return m[1].trim();
  }
  return null;
}

/**
 * https://developer.spotify.com/documentation/widgets/oembed/
 * 인증 없이 thumbnail_url 제공 (트랙·앨범·플레이리스트 등 open.spotify 링크).
 */
async function fetchSpotifyOEmbedThumbnail(pageUrl) {
  let host;
  try {
    host = new URL(pageUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host.includes("spotify.com")) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const api = `https://open.spotify.com/oembed?url=${encodeURIComponent(pageUrl)}`;
    const res = await fetch(api, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    const thumb = data?.thumbnail_url;
    if (!thumb || typeof thumb !== "string") return null;
    if (!isPublicHttpUrl(thumb)) return null;
    return thumb;
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

/**
 * @param {string} pageUrl
 * @returns {Promise<string|null>}
 */
async function fetchOpenGraphImage(pageUrl) {
  const urlStr = String(pageUrl || "").trim();
  if (!urlStr || !isPublicHttpUrl(urlStr)) return null;

  const spotifyThumb = await fetchSpotifyOEmbedThumbnail(urlStr);
  if (spotifyThumb) return spotifyThumb;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const fetched = await fetchPublic(urlStr, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": DEFAULT_UA,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
      },
    });

    clearTimeout(timeout);

    if (!fetched) return null;
    const { res, finalUrl } = fetched;
    if (!res.ok) return null;

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml")
    ) {
      return null;
    }

    const html = await res.text();
    const raw = extractOgImage(html);
    if (!raw) return null;

    let absolute;
    try {
      absolute = new URL(raw, finalUrl).href;
    } catch {
      return null;
    }

    if (!isPublicHttpUrl(absolute)) return null;
    return absolute;
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

module.exports = { fetchOpenGraphImage };
