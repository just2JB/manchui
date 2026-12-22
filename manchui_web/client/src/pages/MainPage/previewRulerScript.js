/**
 * PreviewRuler 의 시험 창 안에서 도는 스크립트. 사이트 CSP 가 인라인 스크립트를 막으므로
 * vercel.json 의 script-src 에 이 글자 그대로의 sha256 해시를 적어 둔다 (바꾸면 해시도 바꾼다. 테스트가 확인한다)
 */
export const RULER_SCRIPT =
  'const tell = () => parent.postMessage(innerWidth, "*"); addEventListener("resize", tell); tell();';
