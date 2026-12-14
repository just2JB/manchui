/**
 * 주요 행적 한 줄의 굵은 글씨 (메인과 관리자 미리보기가 같이 씀).
 * **이렇게** 감싼 말은 굵게, 그 밖에서는 수상 · 대표 말을 저절로 굵게.
 */
const AWARDS_HIGHLIGHT_REGEX = /(에리카 댄스 대표|1위 대상|ON:BOARD|장려상|우수상|대상|대표|1등)/g;
const AWARDS_HIGHLIGHT_WORDS = new Set(["에리카 댄스 대표", "1위 대상", "ON:BOARD", "장려상", "우수상", "대상", "대표", "1등"]);
const MARKED = /(\*\*[^*\n]+?\*\*)/;

/** 행적 한 줄 → [{ text, strong }] */
export const splitAwardHighlights = (text) =>
  String(text ?? "")
    .split(MARKED)
    .filter((chunk) => chunk !== "")
    .flatMap((chunk) => {
      const marked = chunk.match(/^\*\*([^*\n]+?)\*\*$/);
      if (marked) return [{ text: marked[1], strong: true }];
      return chunk
        .split(AWARDS_HIGHLIGHT_REGEX)
        .filter((part) => part !== "")
        .map((part) => ({ text: part, strong: AWARDS_HIGHLIGHT_WORDS.has(part) }));
    });
