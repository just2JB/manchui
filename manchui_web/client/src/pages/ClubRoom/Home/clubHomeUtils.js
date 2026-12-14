import { toVisibleTeamColor } from "../Team/teamColorPresets";
import {
  formatDateKey,
  normalizeDateKey,
  getUpcomingPractices,
  WEEK_LABELS,
} from "../Team/teamCalendarUtils";

export { WEEK_LABELS };

export function parseDateKey(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function enrichPracticesWithTeam(practices, teams) {
  const teamMap = new Map(
    (Array.isArray(teams) ? teams : []).map((t) => [String(t._id), t]),
  );
  return (Array.isArray(practices) ? practices : []).map((practice) => {
    const team = teamMap.get(String(practice.teamId));
    return {
      ...practice,
      teamName: practice.teamName ?? team?.name ?? "팀",
      teamColor: toVisibleTeamColor(practice.teamColor ?? team?.teamColor),
    };
  });
}

export function getHomeUpcomingPractices(practices, { limit = 8 } = {}) {
  return getUpcomingPractices(practices, { limit }).map((practice) => ({
    ...practice,
    teamName: practice.teamName ?? "팀",
    teamColor: practice.teamColor ?? "#E87070",
  }));
}

export function getUpcomingReservations(reservations, now = new Date()) {
  const todayKey = normalizeDateKey(now);
  return (Array.isArray(reservations) ? reservations : [])
    .map((r) => ({ ...r, dateKey: normalizeDateKey(r.date) }))
    .filter((r) => r.dateKey && r.dateKey >= todayKey)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

export function buildPracticeByDate(practices) {
  const map = new Map();
  for (const practice of Array.isArray(practices) ? practices : []) {
    const key = normalizeDateKey(practice?.date);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(practice);
    map.set(key, list);
  }
  return map;
}

export function buildReservationByDate(reservations) {
  const map = new Map();
  for (const reservation of Array.isArray(reservations) ? reservations : []) {
    const key = normalizeDateKey(reservation?.date);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(reservation);
    map.set(key, list);
  }
  return map;
}
