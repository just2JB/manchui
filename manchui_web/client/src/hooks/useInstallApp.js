import { useCallback } from "react";
import { useManchuiModal } from "./ManchuiModal";
import { IN_APP_GUIDE, IOS_GUIDE, MENU_GUIDE, promptInstall, usePwaInstall } from "../utils/pwaInstall";

/** 설치 버튼 동작: 설치 창이 있으면 띄우고, 없으면 기기에 맞는 안내를 보여준다 */
export function useInstallApp() {
  const env = usePwaInstall();
  const manchuiModal = useManchuiModal();
  const install = useCallback(async () => {
    if (env.canPrompt) return promptInstall();
    if (env.inApp) await manchuiModal(IN_APP_GUIDE);
    else if (env.ios) await manchuiModal(IOS_GUIDE);
    else await manchuiModal(MENU_GUIDE);
    return "guided";
  }, [env, manchuiModal]);
  return { ...env, install };
}
