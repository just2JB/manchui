/** 오픈 리디렉션 방지: 같은 앱 내 상대 경로만 허용 */
export function safeInternalPath(raw, fallback = "/club") {
  if (raw == null || typeof raw !== "string") return fallback;
  let s = raw.trim();
  try {
    s = decodeURIComponent(s);
  } catch {
    return fallback;
  }
  // "/\evil.com" 도 브라우저는 "//evil.com"(다른 사이트)으로 해석한다
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\")) return fallback;
  return s || fallback;
}
