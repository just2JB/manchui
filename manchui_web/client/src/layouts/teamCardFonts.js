const HREF = "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Black+Han+Sans&display=swap";

/**
 * 팀 카드 배경 글자(TeamListCard.css)의 글꼴: 영문 Bebas Neue, 한글 Black Han Sans.
 * index.html 에 두면 모든 페이지가 이 CSS 를 받을 때까지 첫 화면을 못 그린다.
 * 카드가 나오는 동아리방 · 관리자에서만, 화면을 막지 않게 스크립트로 붙인다.
 */
export function loadTeamCardFonts() {
  if (document.head.querySelector(`link[href="${HREF}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = HREF;
  document.head.append(link);
}
