const INSIDE = "https://inside.invalid";

/** 브라우저가 읽는 대로 풀었을 때 이 사이트 안의 주소인지. "/\evil.com" · "/<탭>/evil.com" 은 "//evil.com"(다른 사이트)으로 읽힌다 */
function staysInside(path) {
  if (!path.startsWith("/")) return false;
  try {
    const url = new URL(path, INSIDE);
    return url.origin === INSIDE && !url.pathname.startsWith("//");
  } catch {
    return false;
  }
}

/** 오픈 리디렉션 방지: 같은 앱 내 상대 경로만 허용 */
export function safeInternalPath(raw, fallback = "/club") {
  if (raw == null || typeof raw !== "string") return fallback;
  let s = raw.trim();
  try {
    s = decodeURIComponent(s);
  } catch {
    return fallback;
  }
  return staysInside(s) ? s : fallback;
}
