/** 홈의 섹션을 페이지 순서대로: 첫 화면은 댄서(#toJoin), 마지막 화면은 긴 로고와 가입하기(#crew). 왼쪽 세로 목차의 글자 */
export const TOC_SECTIONS = [
  { id: "toJoin", label: "MANCHUI" },
  { id: "about", label: "ABOUT US" },
  { id: "session", label: "ACTIVITIES" },
  { id: "videos", label: "VIDEO" },
  { id: "awards", label: "FAQ" },
  { id: "qna", label: "HISTORY" },
  { id: "crew", label: "JOIN" },
];
/** 섹션 id 를 페이지 순서대로 (MainPage 의 지금 섹션 찾기와 같이 쓴다) */
export const TOC_IDS = TOC_SECTIONS.map((section) => section.id);
