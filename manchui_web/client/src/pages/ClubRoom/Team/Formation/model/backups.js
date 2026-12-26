import { k, t } from "./i18n.js";

/** 백업 목록에 보일 이름과 시각 (앱 model/backups.js 와 같다) */

/** 서버와 앱이 저절로 붙이는 이름. 한국어로 남아 있고, 보일 때 옮긴다 */
const OWN_LABELS = [k("되돌리기 전"), k("기기에서 덮어쓰기 전"), k("앱에서 덮어쓰기 전")].map(String);

function relativeTime(at, now) {
  const min = Math.floor((now - at) / 60000);
  if (min < 1) return t("방금");
  if (min < 60) return t("{n}분 전", { n: min });
  const hour = Math.floor(min / 60);
  if (hour < 24) return t("{n}시간 전", { n: hour });
  const day = Math.floor(hour / 24);
  return day < 7 ? t("{n}일 전", { n: day }) : null;
}

/** "3분 전 · 7월 5일 09:04", 7일이 넘으면 날짜만 */
export function formatWhen(date, now = Date.now()) {
  const d = new Date(date);
  const two = (n) => String(n).padStart(2, "0");
  const abs = t("{m}월 {d}일 {time}", { m: d.getMonth() + 1, d: d.getDate(), time: `${two(d.getHours())}:${two(d.getMinutes())}` });
  const rel = relativeTime(d.getTime(), now);
  return rel ? `${rel} · ${abs}` : abs;
}

/** 목록에 보일 이름: 붙인 이름이 없으면 언제인지 */
export const backupName = ({ label, createdAt }) => (OWN_LABELS.includes(label) ? t(label) : label) || formatWhen(createdAt);
