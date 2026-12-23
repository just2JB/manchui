/** 대형 목록 { choreographies: 요약[] } 고치기 (순수 함수). 최근에 고친 것이 앞 */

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
