/**
 * 시트(구글 시트 · 엑셀)로 나가는 값.
 * 가입 신청서처럼 누구나 쓴 글이 시트에서 수식으로 실행되지 않게, 수식으로 읽히는 첫 글자 앞에 작은따옴표를 붙인다.
 */
const FORMULA_START = /^(?:[\t\r]|\s*[=+\-@])/;
/** 숫자(-3.5, +821012345678)는 수식이 될 수 없어 그대로 둔다 */
const PLAIN_NUMBER = /^\s*[+-]?\d[\d,]*(?:\.\d+)?\s*$/;
/** 줄바꿈이 섞이면 CSV 행이 쪼개지므로 띄어쓰기만 허용한다 */
const PHONE = /^\+?\d[\d ()-]*$/;

const sheetText = (value) => {
  const text = String(value ?? "");
  return FORMULA_START.test(text) && !PLAIN_NUMBER.test(text) ? `'${text}` : text;
};

/** 쉼표 · 따옴표 · 줄바꿈이 있으면 따옴표로 감싼다 */
const quote = (text) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

export const csvCell = (value) => quote(sheetText(value));

/** 구글 주소록이 읽는 전화번호 칸: +82 10-… 도 번호 그대로 */
export const csvPhoneCell = (value) => (PHONE.test(String(value ?? "")) ? String(value) : csvCell(value));

export const toCsv = (rows) => rows.map((cells) => cells.map(csvCell).join(",")).join("\r\n");

/**
 * 시트에 붙여넣기용 (탭 구분).
 * 큰따옴표로 시작하는 칸은 시트가 따옴표를 벗기고 안쪽(=… 수식, 탭 · 줄)을 읽으므로 작은따옴표를 붙인다
 */
const tsvCell = (cell) => {
  const text = sheetText(cell).replace(/[\t\r\n]+/g, " ");
  return text.startsWith('"') ? `'${text}` : text;
};
export const toTsv = (rows) => rows.map((cells) => cells.map(tsvCell).join("\t")).join("\n");

/** 한 칸만 복사할 때: 대화창에도 붙이므로 카카오ID(@…) · 전화번호는 그대로, 함수가 든 수식만 막는다 */
export const singleCellText = (value) => {
  const text = String(value ?? "");
  return /^\s*=|[(|!]/.test(text) ? sheetText(text) : text;
};
