import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CONNECTIONS, goSignIn } from "../../../api/formationSession";
import { useAuth } from "../../../context/AuthContext";
import { safeInternalPath } from "../../../utils/safeInternalPath";
import AppInstall from "./AppInstall";
import FormationMark from "../shell/FormationMark";
import LangMenu from "../shell/LangMenu";
import { SERVICE_NAME } from "../shell/formationBrand";
import LegalLinks from "../legal/LegalLinks";
import LoginStage from "./LoginStage";
import ProviderButton from "./ProviderButton";
import { useProviderTrip } from "./useProviderTrip";
import { useSignInProviders } from "./useSignInProviders";
import { WAKING } from "../../../hooks/useSlow";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 대형 서비스 로그인: 대형 앱과 같은 계정(구글 · 카카오 · Apple). 동아리방 계정으로도 이어서 쓸 수 있다 */
const FormationLogin = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, sessionReady } = useAuth();
  const providers = useSignInProviders();
  const redirectTo = useMemo(() => {
    const p = safeInternalPath(searchParams.get("from"), "/formation");
    return /^\/formation\/(login|auth)/.test(p) ? "/formation" : p;
  }, [searchParams]);
  /** 보기 링크를 받아 온 사람 */
  const invited = /^\/formation\/me\/[^?]+\?(.*&)?key=/.test(redirectTo);

  /** 로그인 방법은 대형 계정의 화면이라 동아리 계정으로는 들어갈 수 없다 */
  const clubTo = redirectTo === CONNECTIONS ? "/formation" : redirectTo;

  const { busy, slow, start } = useProviderTrip((provider, hasLeft) => goSignIn(provider, hasLeft, redirectTo));
  const [error, setError] = useState(location.state?.error ?? "");

  // 이미 로그인돼 있으면 바로 들어간다. stay: 동아리방 로그인만 남아 있으면 여기 머문다
  const stay = Boolean(location.state?.stay);
  useEffect(() => {
    if (sessionReady && user && (!stay || user.account)) navigate(redirectTo, { replace: true });
  }, [sessionReady, user, stay, navigate, redirectTo]);

  const signIn = (provider) => {
    setError("");
    start(provider).catch(() => setError(t("서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.")));
  };

  return (
    <main className="fmAuth">
      <LoginStage className="fmAuth__stage" />
      <LangMenu className="fmAuth__lang" />
      <div className="fmAuth__side">
        <div className="fmAuth__card">
          <div className="fmAuth__brand">
            <FormationMark size={48} />
            <h1 className="fmAuth__title">{SERVICE_NAME}</h1>
            <p className="fmAuth__sub">{invited ? t("로그인하고 공유받은 대형 보기") : t("춤 대형 편집기")}</p>
          </div>

          {providers.map((provider) => (
            <ProviderButton
              key={provider}
              provider={provider}
              busy={busy === provider}
              disabled={busy !== null}
              onClick={() => signIn(provider)}
            />
          ))}
          <Link className="fmAuth__club" data-jelly="wide" to={`/club/login?from=${encodeURIComponent(clubTo)}`}>
            {t("동아리 계정으로 로그인")}
          </Link>
          {error ? (
            <p className="fmAuth__error" role="alert">
              {error}
            </p>
          ) : null}
          {slow ? (
            <p className="fmAuth__note" role="status">
              {t(WAKING)}
            </p>
          ) : null}

          <AppInstall />
          <LegalLinks>
            <Link to="/formation/about" data-jelly="chip">
              {t("소개")}
            </Link>
          </LegalLinks>
        </div>
      </div>
    </main>
  );
};

export default FormationLogin;
