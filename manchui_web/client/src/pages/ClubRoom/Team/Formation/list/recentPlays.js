/**
 * 최근 재생한 안무 (이 기기 · 사용자별로 브라우저에 기억).
 * 홈 '최근 재생한 안무' 칸에 쓴다. 서버에는 저장하지 않는다.
 * 항목: { id, teamId, title, teamName, teamColor, at(ms) }
 */
export const RECENT_PLAY_MAX = 5;
const keyOf = (userId) => `manchui.formation.recent.${userId}`;

export function readRecentPlays(userId) {
  if (!userId) return [];
  try {
    const list = JSON.parse(window.localStorage.getItem(keyOf(userId)) ?? "[]");
    return Array.isArray(list)
      ? list.filter((item) => item && typeof item.id === "string" && typeof item.teamId === "string").slice(0, RECENT_PLAY_MAX)
      : [];
  } catch {
    return [];
  }
}

function write(userId, list) {
  try {
    window.localStorage.setItem(keyOf(userId), JSON.stringify(list.slice(0, RECENT_PLAY_MAX)));
  } catch {
    // 저장 못 해도 재생에는 영향 없음
  }
}

/** 재생할 때마다 맨 앞으로 */
export function recordRecentPlay(userId, entry) {
  if (!userId || !entry?.id || !entry?.teamId) return;
  const rest = readRecentPlays(userId).filter((item) => item.id !== entry.id);
  write(userId, [{ ...entry, at: Date.now() }, ...rest]);
}

/** 한 팀의 지금 목록에 맞춘다: 바뀐 제목을 옮기고, 지워진 안무는 뺀다 */
export function matchRecentPlays(userId, teamId, choreographies) {
  const titles = new Map(choreographies.map(({ _id, title }) => [_id, title]));
  const list = readRecentPlays(userId);
  const next = list
    .filter((item) => item.teamId !== teamId || titles.has(item.id))
    .map((item) => ({ ...item, title: titles.get(item.id) ?? item.title }));
  if (JSON.stringify(next) !== JSON.stringify(list)) write(userId, next);
}

/** 지워졌거나 볼 수 없게 된 안무는 목록에서 뺀다 */
export function forgetRecentPlay(userId, id) {
  if (!userId) return;
  write(
    userId,
    readRecentPlays(userId).filter((item) => item.id !== id),
  );
}
