/** 대형 목록 { choreographies: 요약[] } 고치기 (순수 함수). 최근에 고친 것이 앞 */

import { TITLE_MAX } from "./formation/limits.js";

const timeOf = (item) => Date.parse(item.updatedAt) || 0;

export const findItem = (list, id) => list?.choreographies?.find((item) => item._id === id) ?? null;

/** 하나를 넣거나 바꾼다 */
export function withItem(list, item) {
  const rest = list.choreographies.filter((one) => one._id !== item._id);
  return { ...list, choreographies: [item, ...rest].sort((a, b) => timeOf(b) - timeOf(a)) };
}

/** 하나를 뺀다. 없으면 받은 목록 그대로 */
export function withoutItem(list, id) {
  return findItem(list, id) ? { ...list, choreographies: list.choreographies.filter((one) => one._id !== id) } : list;
}

/** 겹치지 않는 이름: "새 대형", "새 대형 2", … (items: 이미 있는 대형들) */
export function uniqueTitle(base, items) {
  const taken = new Set(items.map((item) => item.title));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i += 1) {
    // 이름이 길면 번호가 잘리지 않게 앞쪽을 줄인다
    const suffix = ` ${i}`;
    const candidate = `${base.slice(0, TITLE_MAX - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}
