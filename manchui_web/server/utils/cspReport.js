/**
 * 브라우저가 보낸 CSP 위반 기록을 로그 한 줄로 줄인다.
 *
 * 받는 모양은 둘이다.
 *   report-uri:    { "csp-report": { "effective-directive", "blocked-uri", "document-uri", "source-file", "line-number" } }
 *   Reporting API: [{ type: "csp-violation", url, body: { effectiveDirective, blockedURL, documentURL, sourceFile, lineNumber } }]
 * 누구나 보낼 수 있는 주소라 모양을 믿지 않고, 받은 글자를 그대로 남기지 않는다 (줄바꿈으로 로그를 꾸밀 수 있다).
 */

/** 한 번에 읽을 기록 수. Reporting API 는 여러 건을 묶어 보낸다 */
const MAX_REPORTS = 20;

/** 확장 프로그램이 일으킨 위반은 사이트와 상관없다: chrome-extension: · moz-extension: · safari-web-extension: … */
const EXTENSION = /^[a-z-]*extension(?::|$)/i;

const text = (value) => (typeof value === "string" ? value.trim() : "");
const cut = (value, max) => (value.length > max ? `${value.slice(0, max)}…` : value);

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** 두 모양을 같은 이름으로 */
function rawReports(body) {
  if (Array.isArray(body)) {
    return body
      .filter((report) => report?.type === "csp-violation" && report.body && typeof report.body === "object")
      .slice(0, MAX_REPORTS)
      .map(({ url, body: b }) => ({
        directive: b.effectiveDirective ?? b.violatedDirective,
        blocked: b.blockedURL ?? b.blockedURI,
        document: b.documentURL ?? url,
        source: b.sourceFile,
        line: b.lineNumber,
      }));
  }
  const report = body?.["csp-report"];
  if (!report || typeof report !== "object") return [];
  return [
    {
      directive: report["effective-directive"] ?? report["violated-directive"],
      blocked: report["blocked-uri"],
      document: report["document-uri"],
      source: report["source-file"],
      line: report["line-number"],
    },
  ];
}

/** 어긴 규칙의 이름만 (예전 브라우저는 violated-directive 에 출처 목록까지 붙인다) */
function directiveOf(value) {
  const name = text(value).split(/\s+/)[0].toLowerCase();
  return /^[a-z-]{1,40}$/.test(name) ? name : "?";
}

/** 막힌 것: 주소는 origin 만, data: · blob: 같은 것은 그 이름만, inline · eval 같은 말은 그대로 */
function blockedOf(value) {
  const raw = text(value);
  if (!raw) return "-";
  const url = parseUrl(raw);
  if (url) return /^(https?|wss?):$/.test(url.protocol) ? url.origin : url.protocol.slice(0, -1);
  const word = raw.toLowerCase();
  return /^[a-z-]{1,40}$/.test(word) ? word : "?";
}

/** DB id · 팀 초대 값 · 긴 숫자 조각은 :id 로. 같은 화면의 기록이 한 줄로 모이고, 초대 값이 기록에 남지 않는다 */
const maskIds = (path) =>
  path
    .split("/")
    .map((part) => (/^[0-9a-f]{20,}$/i.test(part) || /^\d{6,}$/.test(part) ? ":id" : part))
    .join("/");

/** 위반이 난 화면: 경로만. ? · # 뒤에는 로그인 표 같은 값이 실려 올 수 있다 */
function pageOf(url) {
  return url ? cut(maskIds(url.pathname), 80) : "?";
}

/** 위반을 일으킨 파일:줄. 같은 사이트의 파일이면 경로만 */
function sourceOf(value, line, page) {
  const url = parseUrl(text(value));
  if (!url) return "";
  let where = url.protocol.slice(0, -1);
  if (/^https?:$/.test(url.protocol)) {
    const path = maskIds(url.pathname);
    where = url.origin === page?.origin ? path : `${url.origin}${path}`;
  }
  const n = Number(line);
  return cut(Number.isInteger(n) && n > 0 ? `${where}:${n}` : where, 120);
}

/** 받은 본문 → 남길 줄들. 확장 프로그램 탓인 것 · 어긴 규칙이 없는 것(위반 기록이 아니다)은 뺀다 */
function readViolations(body) {
  return rawReports(body)
    .filter((report) => !EXTENSION.test(text(report.blocked)) && !EXTENSION.test(text(report.source)))
    .map((report) => ({ ...report, directive: directiveOf(report.directive) }))
    .filter((report) => report.directive !== "?")
    .map((report) => {
      const page = parseUrl(text(report.document));
      const source = sourceOf(report.source, report.line, page);
      return `${report.directive} ${blockedOf(report.blocked)} · ${pageOf(page)}${source ? ` · ${source}` : ""}`;
    });
}

/**
 * 같은 줄은 ttlMs 동안 한 번만 true. max 개를 넘으면 오래된 것부터 잊는다
 * (값을 바꿔 가며 보내도 메모리가 끝없이 늘지 않게)
 */
function createDedupe({ ttlMs, max }) {
  const seenAt = new Map();
  return (key, now = Date.now()) => {
    const at = seenAt.get(key);
    if (at !== undefined && now - at < ttlMs) return false;
    seenAt.delete(key);
    seenAt.set(key, now);
    if (seenAt.size > max) seenAt.delete(seenAt.keys().next().value);
    return true;
  };
}

module.exports = { readViolations, createDedupe };
