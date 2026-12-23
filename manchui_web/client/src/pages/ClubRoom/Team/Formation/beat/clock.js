/** 92500 → "1:32" */
export function formatClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 66720 → "1:06.72" */
export function formatFineClock(ms) {
  const cs = Math.max(0, Math.round(ms / 10));
  return `${formatClock(Math.floor(cs / 100) * 1000)}.${String(cs % 100).padStart(2, "0")}`;
}
