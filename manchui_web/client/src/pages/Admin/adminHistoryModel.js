/**
 * 웹 설정 '주요 행적' 편집 (순수 함수). 화면에서는 글로 쓰고, 저장 형식은 그대로 [{ year, items }] · 오래된 연도부터.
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

/* ---------- 글로 쓰기: 연도 줄 아래 한 줄에 행적 하나 ---------- */
const YEAR_LINE = /^(\d{4})\s*(?:[~\-–]\s*(\d{2}|\d{4}))?\s*년?$/;
const BULLET = /^(?:[-•·]|\*(?!\*))\s+/;

/** 숫자 연도(2026 · 2012~2022)는 그대로, 그 밖의 이름은 '# 이름' 줄로 */
const headingOf = (year) => (YEAR_LINE.test(year) ? year : `# ${year}`);

/** [{ year, items }] → 글 (최근 연도부터, 연도 사이 빈 줄) */
export const historyToText = (history) =>
  [...normalizeHistory(history)]
    .reverse()
    .map((block) => [headingOf(block.year), ...block.items].join("\n"))
    .join("\n\n");

/**
 * 글 → { history, errors }. history 는 저장 형식 (오래된 연도부터, 같은 연도는 합침).
 * 연도 줄: 2026 · 2012~2022 · 2024년, 또는 '# 이름'. 그 아래 줄마다 행적 하나 (앞의 - · • 는 지움). 빈 줄은 무시.
 * errors: [{ line (1부터, 줄과 상관없으면 0), message }]
 */
export const parseHistoryText = (text) => {
  const errors = [];
  const blocks = [];
  let current = null;
  String(text ?? "")
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const line = raw.trim();
      const at = index + 1;
      if (!line) return;
      const year = line.match(YEAR_LINE);
      if (year || line.startsWith("#")) {
        let label = line.replace(/^#+\s*/, "");
        if (year) label = year[2] ? `${year[1]}~${year[2].length === 2 ? year[1].slice(0, 2) + year[2] : year[2]}` : year[1];
        if (!label) {
          errors.push({ line: at, message: "'#' 뒤에 연도 이름을 써 주세요" });
          current = null;
          return;
        }
        if (label.length > MAX_YEAR_LENGTH) errors.push({ line: at, message: `연도 이름은 ${MAX_YEAR_LENGTH}자까지예요` });
        current = { year: label, items: [] };
        blocks.push(current);
        return;
      }
      if (!current) {
        errors.push({ line: at, message: "위에 연도 줄(예: 2026)이 있어야 해요" });
        return;
      }
      const item = line.replace(BULLET, "").trim();
      if (item.length > MAX_ITEM_LENGTH) errors.push({ line: at, message: `한 줄은 ${MAX_ITEM_LENGTH}자까지예요 (지금 ${item.length}자)` });
      current.items.push(item);
    });
  const history = cleanHistory(blocks);
  for (const block of history) {
    if (block.items.length > MAX_ITEMS) errors.push({ line: 0, message: `${block.year}: 한 해에 ${MAX_ITEMS}개까지예요` });
  }
  if (history.length > MAX_YEARS) errors.push({ line: 0, message: `연도는 ${MAX_YEARS}개까지예요` });
  return { history, errors };
};

export const sameHistory = (a, b) => JSON.stringify(a) === JSON.stringify(b);
