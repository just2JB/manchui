/**
 * 웹 설정 '주요 행적' 편집 (순수 함수). 저장 형식은 그대로 [{ year, items }] · 오래된 연도부터.
 * 연도 순서는 손으로 옮기지 않고 앞의 숫자로 자동 정렬 ("2012~2022" → 2012), 같은 연도 이름은 하나로 합친다.
 */
export const MAX_YEARS = 60;
export const MAX_ITEMS = 30;
export const MAX_ITEM_LENGTH = 200;
export const MAX_YEAR_LENGTH = 30;

const yearKey = (label) => {
  const m = String(label).match(/\d{4}/);
  return m ? Number(m[0]) : Number.POSITIVE_INFINITY;
};

/** 앞 숫자 오름차순, 숫자가 없으면 뒤로 (같으면 원래 순서) */
export const sortHistory = (history) =>
  history
    .map((block, index) => ({ block, index }))
    .sort((a, b) => yearKey(a.block.year) - yearKey(b.block.year) || a.index - b.index)
    .map(({ block }) => block);

/** 불러온 값: 연도 이름 정리, 같은 연도 합치기, 정렬 */
export const normalizeHistory = (history) => {
  const merged = new Map();
  for (const block of history ?? []) {
    const year = String(block?.year ?? "").trim();
    if (!year) continue;
    const items = (Array.isArray(block.items) ? block.items : []).map((item) => String(item ?? ""));
    merged.set(year, [...(merged.get(year) ?? []), ...items]);
  }
  return sortHistory([...merged].map(([year, items]) => ({ year, items })));
};

/** 저장할 값: 빈 항목 · 빈 연도 빼고 길이 자르기 */
export const cleanHistory = (history) =>
  normalizeHistory(
    history.map((block) => ({
      year: block.year.trim().slice(0, MAX_YEAR_LENGTH),
      items: block.items.map((item) => item.trim().slice(0, MAX_ITEM_LENGTH)).filter(Boolean),
    })),
  ).filter((block) => block.items.length > 0);

const mapYear = (history, year, fn) => history.map((block) => (block.year === year ? { ...block, items: fn(block.items) } : block));

/** 그 연도 맨 뒤에 추가 (연도가 없으면 새로 만들고 정렬) */
export const addItem = (history, year, text) => {
  const label = year.trim().slice(0, MAX_YEAR_LENGTH);
  const item = text.trim().slice(0, MAX_ITEM_LENGTH);
  if (!label || !item) return history;
  if (history.some((block) => block.year === label)) return mapYear(history, label, (items) => [...items, item]);
  return sortHistory([...history, { year: label, items: [item] }]);
};

export const updateItem = (history, year, index, text) =>
  mapYear(history, year, (items) => items.map((item, i) => (i === index ? text.slice(0, MAX_ITEM_LENGTH) : item)));

export const removeItem = (history, year, index) => mapYear(history, year, (items) => items.filter((_, i) => i !== index));

export const moveItem = (history, year, index, delta) =>
  mapYear(history, year, (items) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return items;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });

/** 연도 이름 바꾸기: 이미 있는 이름이면 그 연도 뒤에 합친다 */
export const renameYear = (history, from, to) => {
  const label = to.trim().slice(0, MAX_YEAR_LENGTH);
  if (!label || label === from) return history;
  const moving = history.find((block) => block.year === from);
  if (!moving) return history;
  const rest = history.filter((block) => block.year !== from);
  if (rest.some((block) => block.year === label)) return mapYear(rest, label, (items) => [...items, ...moving.items]);
  return sortHistory([...rest, { year: label, items: moving.items }]);
};

export const removeYear = (history, year) => history.filter((block) => block.year !== year);

export const sameHistory = (a, b) => JSON.stringify(a) === JSON.stringify(b);
