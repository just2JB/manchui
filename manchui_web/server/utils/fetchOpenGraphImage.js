/**
 * 링크 썸네일 URL 추출.
 * - Spotify: 공식 oEmbed(JSON의 thumbnail_url) — 앨범/트랙/플레이리스트 커버에 가깝게 동작하는 편.
 * - 그 외: HTML og:image / twitter:image (벅스·멜론 등).
 * Instagram 등은 로그인·봇 차단으로 자주 실패할 수 있음.
 */

const dns = require("dns");
const net = require("net");
const { Agent, fetch } = require("undici");

const MAX_REDIRECTS = 3;

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

/**
 * 사설·루프백·링크로컬(클라우드 메타데이터 169.254.169.254 포함) 등 내부 주소 대역.
 * IPv4 를 IPv6 로 적은 ::ffff:127.0.0.1 · ::ffff:7f00:1 은 BlockList 가 IPv4 대역으로 검사한다.
 */
const PRIVATE_RANGES = new net.BlockList();
[
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 16],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
].forEach(([address, prefix]) => PRIVATE_RANGES.addSubnet(address, prefix, "ipv4"));
[
  ["::", 96], // :: · ::1 · IPv4 를 그대로 담은 옛 표기
  ["64:ff9b::", 96], // IPv4 를 담은 주소 (NAT64)
  ["2002::", 16], // IPv4 를 담은 주소 (6to4)
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
].forEach(([address, prefix]) => PRIVATE_RANGES.addSubnet(address, prefix, "ipv6"));

function isPrivateIp(ip) {
  const family = net.isIP(ip);
  return family === 0 || PRIVATE_RANGES.check(ip, family === 6 ? "ipv6" : "ipv4");
}

function hostnameOf(u) {
  return u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
}

/** 형식만 보는 검사. 이름이 어디를 가리키는지는 연결할 때 publicLookup 이 본다 */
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

/**
 * 이름을 풀어 나온 주소가 모두 공인 주소일 때만 연결한다.
 * 미리 확인하고 나서 연결하면, 연결할 때 이름을 다시 풀어 그 사이에 내부 주소로 바꿔 둘 수 있다 (DNS 리바인딩).
 */
function publicLookup(hostname, options, done) {
  dns.lookup(hostname, { ...options, all: true }, (error, found) => {
    if (error) return done(error);
    if (found.length === 0 || found.some(({ address }) => isPrivateIp(address))) {
      return done(new Error("공인 주소가 아닙니다."));
    }
    return options.all ? done(null, found) : done(null, found[0].address, found[0].family);
  });
}

const publicOnly = new Agent({ connect: { lookup: publicLookup } });

/** 리디렉션을 직접 따라가며 매번 주소를 다시 검사한다 */
async function fetchPublic(urlString, init) {
  let current = urlString;
  for (let i = 0; i <= MAX_REDIRECTS; i += 1) {
    if (!isPublicHttpUrl(current)) return null;
    const res = await fetch(current, { ...init, redirect: "manual", dispatcher: publicOnly });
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

/** 이보다 긴 meta 태그는 버린다 ('>' 가 빠진 깨진 문서) */
const MAX_TAG_LENGTH = 4096;

/**
 * <meta property|name="key" content="..."> 를 모두 모은다 (속성 순서 · 따옴표 종류 무관).
 * 앞에서부터 한 번만 훑는다: /<meta[^>]*>/ 로 찾으면 '>' 가 없는 문서에서
 * '<meta' 마다 끝까지 다시 읽어, 큰 문서 하나에 서버가 멈춘다.
 */
function readMetaTags(html) {
  const metas = [];
  const open = /<meta\b/gi;
  let found = open.exec(html);
  while (found) {
    const end = html.indexOf(">", found.index);
    if (end < 0) break;
    if (end - found.index < MAX_TAG_LENGTH) {
      const tag = html.slice(found.index, end);
      const nameM = tag.match(/\b(?:property|name|itemprop)\s*=\s*(["'])(.*?)\1/i);
      const contentM = nameM && tag.match(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i);
      if (contentM) metas.push({ key: nameM[2].trim().toLowerCase(), content: contentM[2] });
    }
    open.lastIndex = end + 1;
    found = open.exec(html);
  }
  return metas;
}

/** keys 순서대로 처음 나오는 값 */
function pickMeta(metas, keys) {
  for (const key of keys) {
    for (const meta of metas) {
      const value = meta.key === key ? decodeEntities(meta.content).trim() : "";
      if (value) return value;
    }
  }
  return null;
}

/** <title> 안의 글. 여는 태그와 닫는 태그를 한 번씩만 찾는다 (readMetaTags 와 같은 이유) */
function readTitleTag(html) {
  const open = html.search(/<title[\s>]/i);
  const start = open < 0 ? -1 : html.indexOf(">", open);
  if (start < 0) return null;
  const rest = html.slice(start + 1);
  const end = rest.search(/<\/title>/i);
  return end < 0 ? null : rest.slice(0, end);
}

function extractOgImage(html, metas = readMetaTags(html || "")) {
  return pickMeta(metas, ["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"]);
}

function extractTitle(html, metas = readMetaTags(html || "")) {
  const og = pickMeta(metas, ["og:title", "twitter:title"]);
  if (og) return og;
  return decodeEntities(readTitleTag(html || "") ?? "").replace(/\s+/g, " ").trim() || null;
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
    const metas = readMetaTags(html);
    let thumbnailUrl = null;
    const raw = extractOgImage(html, metas);
    if (raw) {
      try {
        thumbnailUrl = safeThumb(new URL(raw, finalUrl).href);
      } catch {
        thumbnailUrl = null;
      }
    }
    return {
      title: cleanText(extractTitle(html, metas)),
      author: cleanText(pickMeta(metas, ["music:musician_description", "og:music:musician", "author"]), 100),
      thumbnailUrl,
      siteName: cleanText(pickMeta(metas, ["og:site_name"]), 60),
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

module.exports = { fetchOpenGraphImage, fetchLinkPreview, extractTitle, extractOgImage, isPublicHttpUrl };
