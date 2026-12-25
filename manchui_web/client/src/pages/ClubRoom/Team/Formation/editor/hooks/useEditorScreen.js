import { useMediaQuery } from "../../../../../../hooks/useMediaQuery";

const LANDSCAPE = "(orientation: landscape) and (max-height: 500px)";
const NARROW = `(max-width: 819px), ${LANDSCAPE}`;

/**
 * 편집기 배치를 고르는 화면 크기
 * - narrow: 폰. 재생바는 맨 아래, 확대·축소는 무대 아래 설정 줄에
 * - landscape: 폰 가로. 타임라인 · 재생 줄을 맨 아래 칸에
 * - tall: 폰 세로. 편집 · 재생 모드가 같은 뼈대를 쓴다 (모드를 바꿔도 무대 · 타임라인 · 버튼 자리가 그대로)
 */
export function useEditorScreen() {
  const narrow = useMediaQuery(NARROW);
  const landscape = useMediaQuery(LANDSCAPE);
  return { narrow, landscape, tall: narrow && !landscape };
}
