/** 서비스 이름 (상단 · 로그인 · 스플래시 · 탭 제목) */
export const SERVICE_NAME = "여기?";

/** 표시: 물음표 = 점선 동선 + 아래 댄서 점 (고르지 않은 상태) */
export const MARK_PATH =
  "M12.2 13 C12.2 9.4 15 7.4 18.2 7.4 C21.6 7.4 24.2 9.6 24.2 12.6 C24.2 15.6 21.6 16.6 19.6 18 C18.4 18.9 18 19.8 18 22";
export const MARK_HERE = [18, 28];

/** 대형 서비스 안에서 쓰는 파비콘: 어두운 판 위 점선 물음표 + 댄서 점 */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect x="1" y="1" width="34" height="34" rx="10" fill="#111"/><path d="${MARK_PATH}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="0.1 3.4"/><circle cx="${MARK_HERE[0]}" cy="${MARK_HERE[1]}" r="3" fill="#fff"/></svg>`;
