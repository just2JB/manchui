import { useEffect } from "react";
import { useAppSettings } from "../../context/AppSettingsContext";

/** 메인 '주요 행적' 기본 문구 — 관리자 웹페이지 설정에서 바꾸지 않았을 때 */
export const DEFAULT_HISTORY = [
  {
    year: "2012~2022",
    items: ["창립 및 다수의 교내 행사 수상"],
  },
  {
    year: "2023",
    items: [
      "봄축제 'ESPERO : PANG!' 끼페스티벌 4위 장려상",
      "가을축제 'DDING-DONG' 동아리 공연 'HYLIGHT' 1위 대상",
      "제1회 안산 유니온 페스타 에리카 댄스 대표",
      "제1회 안산 유니온 페스타 1위 대상",
    ],
  },
  {
    year: "2024",
    items: [
      "봄축제 'ESPERO : BEAT' 끼페스티벌 'HEART:BEAT' 2위 우수상",
      "가을축제 'HYRICA : FALL:ING' 동아리 공연 1위 대상",
      "제2회 안산 유니온 페스타 에리카 댄스 대표",
      "제2회 안산 유니온 페스타 1위 대상",
    ],
  },
  {
    year: "2025",
    items: [
      "가을축제 'ESPERO : STAGE:0' 끼페스티벌 2위 우수상",
      "제3회 안산 유니온 페스타 에리카 댄스 대표",
      "제3회 안산 유니온 페스타 1위 대상",
      "BUZZ ON: Trigger Point 개최",
      "Monster Korea, Homura Film와 협업",
    ],
  },
  {
    year: "2026",
    items: [
      "봄 축제 ON:BOARD 3위 장려상",
      "BUZZ ON:SOPHMORE 개최",
      "Monster Korea, Homura Film와 협업",
      "농협은행 유튜브 예능 올랭말랭 출연",
    ],
  },
];

/** 메인에서 펼쳐 두는 최근 연도 수 (나머지는 '더 보기') */
export const HISTORY_VISIBLE_YEARS = 5;

const AWARDS_HIGHLIGHT_REGEX = /(에리카 댄스 대표|1위 대상|ON:BOARD|장려상|우수상|대상|대표|1등)/g;
const AWARDS_HIGHLIGHT_WORDS = new Set(["에리카 댄스 대표", "1위 대상", "ON:BOARD", "장려상", "우수상", "대상", "대표", "1등"]);

/** 행적 한 줄 → [{ text, strong }]: 수상 · 대표 말은 굵게 (메인과 관리자 편집 화면이 같이 씀) */
export const splitAwardHighlights = (text) =>
  String(text ?? "")
    .split(AWARDS_HIGHLIGHT_REGEX)
    .filter((part) => part !== "")
    .map((part) => ({ text: part, strong: AWARDS_HIGHLIGHT_WORDS.has(part) }));

/** 관리자 웹페이지 설정에 저장된 주요 행적 (없으면 기본 문구) */
export function useClubHistory() {
  const { joinConfig, ensureJoinConfigLoaded } = useAppSettings();
  useEffect(() => {
    void ensureJoinConfigLoaded();
  }, [ensureJoinConfigLoaded]);
  const saved = joinConfig?.history;
  return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_HISTORY;
}
