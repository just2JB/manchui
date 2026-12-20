/** 설치 안내에 쓰는 순수 함수 (브라우저 API 없이 테스트할 수 있게 분리) */

export const SNOOZE_KEY = "manchui:installNoticeClosedAt";
export const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

const IN_APP_RE = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|everytimeApp|DaumApps/i;

/** touchPoints: navigator.maxTouchPoints. iPad 사파리는 UA가 맥과 같아서 터치 여부로 가른다 */
export function installEnv(ua = "", standalone = false, touchPoints = 0) {
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  return { installed: Boolean(standalone), ios, inApp: IN_APP_RE.test(ua) };
}

export function isSnoozed(stored, now) {
  const at = Number(stored);
  if (!stored || !Number.isFinite(at)) return false;
  return now - at < SNOOZE_MS;
}
