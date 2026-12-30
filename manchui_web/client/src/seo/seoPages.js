/**
 * 검색 · 공유용 페이지 정보 (제목 · 설명 · 대표 주소).
 * 빌드할 때 vite.config.js 가 공개 페이지마다 HTML 을 따로 만들고
 * (검색 로봇 · 카카오톡 미리보기는 JS 를 안 돌리고 처음 받은 HTML 만 본다),
 * 화면에서는 RouteSeo 가 페이지를 옮길 때 같은 값으로 바꾼다.
 */
import { FAVICON_SVG, SERVICE_NAME } from "../pages/Formation/shell/formationBrand.js";
import { FORMATION_SITE } from "../utils/formationSite.js";

export const SITE_URL = "https://www.maaaaaaanchui.com";

export const SEO_PAGES = {
  "/": {
    title: "만취 | 한양대학교 ERICA 댄스동아리 - 만가지를 취하다",
    ogTitle: "만취 | 한양대학교 ERICA 댄스동아리",
    description:
      "만취는 한양대학교 ERICA 댄스동아리입니다. 만가지를 취하다. 정기공연, 축제, 다양한 댄스 활동을 합니다. 한양대 댄스동아리 만취 공식 홈페이지.",
  },
  "/join": {
    title: "가입 신청 | 만취 - 한양대 ERICA 댄스동아리",
    description:
      "한양대학교 ERICA 댄스동아리 만취 신입 부원 모집. 모집 기간과 절차를 확인하고 가입 신청하세요.",
  },
  "/contact": {
    title: "연락처 | 만취 - 한양대 ERICA 댄스동아리",
    description: "만취에 공연 · 협업 · 가입 문의하기. 인스타그램 DM 으로 연락해 주세요.",
  },
  "/goods": {
    title: "굿즈 | 만취 공식 스토어",
    description: "한양대 ERICA 댄스동아리 만취 공식 스토어. 만취 굿즈를 만나 보세요.",
  },
  "/privacy": {
    title: "개인정보처리방침 | 만취",
    description: "한양대 ERICA 댄스동아리 만취 홈페이지 개인정보처리방침.",
  },
  "/terms": {
    title: "이용약관 | 만취",
    description: "한양대 ERICA 댄스동아리 만취 홈페이지 이용약관.",
  },
};

function cleanPath(pathname) {
  const path = String(pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  return path || "/";
}

/**
 * 주소에 맞는 정보. 끝의 / 는 무시하고, 목록에 없는 주소는 가까운 윗 주소의 정보를 쓴다
 * (/join/form → 가입 신청). 대표 주소(url)는 그 주소 그대로.
 */
export function seoFor(pathname) {
  const path = cleanPath(pathname);
  let key = path;
  while (!SEO_PAGES[key] && key !== "/") {
    key = key.slice(0, key.lastIndexOf("/")) || "/";
  }
  const page = SEO_PAGES[key];
  return {
    title: page.title,
    ogTitle: page.ogTitle ?? page.title,
    description: page.description,
    url: SITE_URL + (path === "/" ? "/" : path),
  };
}

/** 예전에 나눈 /formation 링크의 미리보기. 대형은 만취와 따로 된 서비스라 만취의 이름 · 그림을 쓰지 않는다 */
export const FORMATION_SEO = {
  title: SERVICE_NAME,
  ogTitle: SERVICE_NAME,
  description: "팀 대형과 동선을 짜고, 음원에 맞춰 재생하고, 같이 봐요.",
  url: `${FORMATION_SITE}/`,
};

/** index.html 에서 만취의 정보(<!-- club --> … <!-- /club -->)를 빼고 대형 서비스의 것을 넣은 HTML */
export function formationHtml(html) {
  const { title, description, url } = FORMATION_SEO;
  const club = /[ \t]*<!-- club -->[\s\S]*?<!-- \/club -->\r?\n?/g;
  if (!club.test(html)) throw new Error("index.html 에서 <!-- club --> 를 찾지 못했어요");
  const head = [
    `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(FAVICON_SVG)}" />`,
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta name="apple-mobile-web-app-title" content="${escapeHtml(title)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(title)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:card" content="summary" />`,
  ];
  return html.replace(club, "").replace("</head>", `  ${head.join("\n    ")}\n  </head>`);
}

const escapeHtml = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** index.html 의 제목 · 설명 · 대표 주소 · 공유 정보를 바꾼 HTML. 바꿀 태그가 없으면 빌드를 멈춘다 */
export function withSeo(html, meta) {
  const attr = (pattern, value) => [
    pattern,
    (_, start, end) => start + escapeHtml(value) + end,
  ];
  const swaps = [
    [/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(meta.title)}</title>`],
    attr(/(<meta\s+name="description"\s+content=")[^"]*(")/, meta.description),
    attr(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, meta.url),
    attr(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, meta.url),
    attr(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, meta.ogTitle),
    attr(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, meta.description),
  ];
  let out = html;
  for (const [pattern, replace] of swaps) {
    if (!pattern.test(out)) throw new Error(`index.html 에서 ${pattern} 를 찾지 못했어요`);
    out = out.replace(pattern, replace);
  }
  return out;
}
