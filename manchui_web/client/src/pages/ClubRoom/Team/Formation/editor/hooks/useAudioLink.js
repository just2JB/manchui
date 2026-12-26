import { downloadAudio } from "../../../../../../api/assetsApi";
import { useManchuiModal } from "../../../../../../hooks/ManchuiModal";
import { t } from "../../model/i18n";

/**
 * 이 대형에 연결한 음원. 올리기 · 지우기를 기다리는 동안 대형을 고쳤을 수 있어 최신 문서에 넣는다.
 * getDoc: 가장 최신 문서 · onPatch: 그 문서에 넣는다
 */
export function useAudioLink({ getDoc, onPatch }) {
  const modal = useManchuiModal();
  const connect = (id) => onPatch({ audioAssetId: id });
  return {
    connect,
    /** 음원을 지웠다: 연결돼 있던 것이면 푼다 */
    forget: (id) => {
      if (getDoc().audioAssetId === id) connect(null);
    },
    download: async (id) => {
      if (!id) return;
      try {
        await downloadAudio(id);
      } catch (error) {
        await modal(error.response?.data?.message ?? t("음원을 내려받지 못했어요."));
      }
    },
  };
}
