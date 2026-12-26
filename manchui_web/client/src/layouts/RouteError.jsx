import { useEffect, useRef, useState } from "react";
import { useRouteError } from "react-router-dom";
import { PageLoadError, claimReload } from "./lazyPage";
import "./PreparingPage.css";
import { t } from "../pages/ClubRoom/Team/Formation/model/i18n";

/** 화면 코드를 못 받았거나 화면을 그리다 오류가 났을 때 (App.jsx 의 errorElement) */
const RouteError = () => {
  const error = useRouteError();
  const canReload = error instanceof PageLoadError && error.autoReload;
  const [gaveUp, setGaveUp] = useState(false);
  const claimedRef = useRef(false);

  // 이때 주소는 이미 누른 페이지로 바뀌어 있어서, 새로 고치면 그 페이지가 열린다.
  // 방금 새로 고쳤는데 또 실패했으면 되풀이하지 않고 오류 화면을 보여 준다
  useEffect(() => {
    if (!canReload) return;
    if (claimedRef.current || claimReload()) {
      claimedRef.current = true;
      window.location.reload();
    } else {
      setGaveUp(true);
    }
  }, [canReload]);

  if (canReload && !gaveUp) return <div className="routeFallback" aria-hidden />;

  return (
    <div className="preparingPage preparingPage--club">
      <div className="preparingCard preparingCard--compact" role="alert">
        <h1 className="preparingCard__title preparingCard__title--main">{t("화면을 불러오지 못했어요")}</h1>
        <p className="preparingCard__desc">{t("인터넷 연결을 확인하고 새로 고쳐 주세요.")}</p>
        <div className="preparingCard__actions">
          <button
            type="button"
            className="preparingCard__btn preparingCard__btn--primary"
            onClick={() => window.location.reload()}
          >
            {t("새로 고침")}
          </button>
          {/* 새로 고쳐도 그 화면만 계속 안 될 때 빠져나갈 길. 페이지를 새로 연다 */}
          <a href="/" className="preparingCard__btn preparingCard__btn--ghost">
            {t("홈으로")}
          </a>
        </div>
      </div>
    </div>
  );
};

export default RouteError;
