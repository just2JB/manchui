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

/** &amp; &#39; &#x27; 같은 HTML 엔티티를 글자로 */
function decodeEntities(str) {
  return String(str)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

/** <meta property|name="key" content="..."> (속성 순서 · 따옴표 종류 무관) */
function readMeta(html, keys) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const key of keys) {
    for (const tag of tags) {
      const nameM = tag.match(/\b(?:property|name|itemprop)\s*=\s*(["'])(.*?)\1/i);
      if (!nameM || nameM[2].trim().toLowerCase() !== key) continue;
      const contentM = tag.match(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i);
      const value = contentM ? decodeEntities(contentM[2]).trim() : "";
      if (value) return value;
    }
  }
  return null;
}

function extractOgImage(html) {
  if (!html || typeof html !== "string") return null;
  return readMeta(html, ["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"]);
}

function extractTitle(html) {
  if (!html || typeof html !== "string") return null;
  const og = readMeta(html, ["og:title", "twitter:title"]);
  if (og) return og;
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1]).replace(/\s+/g, " ").trim() || null : null;
}

function cleanText(value, max = 200) {
  if (!value || typeof value !== "string") return null;
  const v = value.replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : null;
}

function safeThumb(value) {
  return value && typeof value === "string" && isPublicHttpUrl(value) ? value : null;
}

const MAX_BODY_BYTES = 1024 * 1024;

/** 응답 본문을 최대 maxBytes 까지만 읽는다 (아주 큰 응답으로 메모리를 잡아먹지 않게) */
async function readCapped(res, maxBytes = MAX_BODY_BYTES) {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes * 4) return null;
  if (!res.body || typeof res.body.getReader !== "function") {
    return (await res.text()).slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  try {
    await reader.cancel();
  } catch {
    /* 이미 끝남 */
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).subarray(0, maxBytes).toString("utf8");
}

/** oEmbed JSON 요청: 리디렉션도 공인 주소인지 매번 확인 (fetchPublic) */
async function fetchJson(url, ms = 7000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    const fetched = await fetchPublic(url, {
      signal: controller.signal,
      headers: { Accept: "application/json", "User-Agent": DEFAULT_UA },
    });
    if (!fetched || !fetched.res.ok) return null;
    const text = await readCapped(fetched.res, 256 * 1024);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function hostOf(pageUrl) {
  try {
    return new URL(pageUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * oEmbed 가 있는 곳은 공식 oEmbed 로 (제목 · 채널/아티스트 · 썸네일).
 * https://developer.spotify.com/documentation/embeds/reference/oembed
 */
async function fetchOEmbedPreview(pageUrl) {
  const host = hostOf(pageUrl);
  let api = null;
  let siteName = null;
  if (host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    api = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(pageUrl)}`;
    siteName = "YouTube";
  } else if (host.endsWith("spotify.com")) {
    api = `https://open.spotify.com/oembed?url=${encodeURIComponent(pageUrl)}`;
    siteName = "Spotify";
  } else if (host === "vimeo.com" || host === "player.vimeo.com") {
    api = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(pageUrl)}`;
    siteName = "Vimeo";
  } else if (host === "soundcloud.com" || host === "m.soundcloud.com") {
    api = `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(pageUrl)}`;
    siteName = "SoundCloud";
  }
  if (!api) return null;
  const data = await fetchJson(api);
  if (!data) return null;
  return {
    title: cleanText(data.title),
    author: cleanText(data.author_name, 100),
    thumbnailUrl: safeThumb(data.thumbnail_url),
    siteName,
  };
}

/** 그 외: 페이지 HTML 의 og:title · og:image · og:site_name */
async function fetchHtmlPreview(urlStr) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const fetched = await fetchPublic(urlStr, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": DEFAULT_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8",
      },
    });
    if (!fetched) return null;
    const { res, finalUrl } = fetched;
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return null;
    }
    // 아주 큰 페이지는 앞부분(head)만 보면 충분하다
    const html = await readCapped(res);
    if (!html) return null;
    let thumbnailUrl = null;
    const raw = extractOgImage(html);
    if (raw) {
      try {
        thumbnailUrl = safeThumb(new URL(raw, finalUrl).href);
      } catch {
        thumbnailUrl = null;
      }
    }
    return {
      title: cleanText(extractTitle(html)),
      author: cleanText(readMeta(html, ["music:musician_description", "og:music:musician", "author"]), 100),
      thumbnailUrl,
      siteName: cleanText(readMeta(html, ["og:site_name"]), 60),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 링크 미리보기: 제목 · 만든 사람 · 썸네일 · 사이트 이름 (모르면 null).
 * @param {string} pageUrl
 * @returns {Promise<{title: string|null, author: string|null, thumbnailUrl: string|null, siteName: string|null} | null>}
 */
async function fetchLinkPreview(pageUrl) {
  const urlStr = String(pageUrl || "").trim();
  if (!urlStr || !isPublicHttpUrl(urlStr)) return null;
  const viaOEmbed = await fetchOEmbedPreview(urlStr);
  if (viaOEmbed && (viaOEmbed.title || viaOEmbed.thumbnailUrl)) return viaOEmbed;
  return fetchHtmlPreview(urlStr);
}

/**
 * @param {string} pageUrl
 * @returns {Promise<string|null>}
 */
async function fetchOpenGraphImage(pageUrl) {
  const preview = await fetchLinkPreview(pageUrl);
  return preview?.thumbnailUrl ?? null;
}

module.exports = { fetchOpenGraphImage, fetchLinkPreview, extractTitle, extractOgImage };
