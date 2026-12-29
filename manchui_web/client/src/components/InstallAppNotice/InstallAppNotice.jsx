import { useState } from "react";
import { IoCloseOutline } from "react-icons/io5";
import { useInstallApp } from "../../hooks/useInstallApp";
import { isNoticeSnoozed, snoozeNotice } from "../../utils/pwaInstall";
import "./InstallAppNotice.css";

/** 브라우저로 들어온 사람에게 한 번 띄우는 설치 안내. 닫으면 14일 동안 안 뜬다 @param {{ hidden?: boolean }} props hidden: 잠시 치워 둔다 */
export default function InstallAppNotice({ hidden = false }) {
  const { installed, ios, inApp, canPrompt, install } = useInstallApp();
  const [closed, setClosed] = useState(isNoticeSnoozed);

  if (closed || installed || inApp || !(canPrompt || ios)) return null;

  const close = () => {
    snoozeNotice();
    setClosed(true);
  };

  const onInstall = async () => {
    const result = await install();
    if (result !== "accepted") close();
  };

  return (
    <div className="installNotice" role="status" hidden={hidden}>
      <span className="installNotice__text">만취를 앱으로 설치할 수 있어요</span>
      <button type="button" className="installNotice__install" onClick={onInstall}>
        설치
      </button>
      <button type="button" className="installNotice__close" aria-label="닫기" onClick={close}>
        <IoCloseOutline aria-hidden="true" />
      </button>
    </div>
  );
}
