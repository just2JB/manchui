/* 이름 찾기: 그냥 포함 + 한글 초성(ㄱㄴㄷ…)으로도 */
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const toCho = (text) =>
  [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00;
      return code >= 0 && code < 11172 ? CHO[Math.floor(code / 588)] : ch;
    })
    .join("");
const isChoOnly = (q) => [...q].every((ch) => CHO.includes(ch) || ch === " ");

export function nameMatches(name, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const n = String(name ?? "").toLowerCase();
  if (n.includes(q)) return true;
  return isChoOnly(q) && toCho(n).includes(q.replace(/\s/g, ""));
}
