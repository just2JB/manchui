import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { goSignIn } from "../../../api/formationSession";
import { useAuth } from "../../../context/AuthContext";
import { safeInternalPath } from "../../../utils/safeInternalPath";
import AppInstall from "./AppInstall";
import FormationMark from "../shell/FormationMark";
import LangMenu from "../shell/LangMenu";
import { SERVICE_NAME } from "../shell/formationBrand";
import LegalLinks from "../legal/LegalLinks";
import LoginStage from "./LoginStage";
import ProviderButton from "./ProviderButton";
import { useSignInProviders } from "./useSignInProviders";
import { useSlow, WAKING } from "../../../hooks/useSlow";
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

  const [busy, setBusy] = useState(null); // "kakao" | "google" | "apple"
  const slow = useSlow(busy !== null);
  const [error, setError] = useState(location.state?.error ?? "");

  // 이미 로그인돼 있으면 바로 들어간다. 방금 로그아웃하고 왔으면(stay) 동아리방 로그인이 남아 있어도 여기 머문다
  const stay = Boolean(location.state?.stay);
  useEffect(() => {
    if (sessionReady && user && !stay) navigate(redirectTo, { replace: true });
  }, [sessionReady, user, stay, navigate, redirectTo]);

  // 로그인 회사의 화면에서 뒤로 돌아오면 멈춰 둔 화면이 그대로 뜬다: 단추를 다시 쓸 수 있게
  useEffect(() => {
    const onShow = (event) => event.persisted && setBusy(null);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const start = async (provider) => {
    setBusy(provider);
    setError("");
    try {
      await goSignIn(provider, redirectTo);
    } catch {
      setError(t("서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요."));
      setBusy(null);
    }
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
              onClick={() => void start(provider)}
            />
          ))}
          <Link className="fmAuth__club" data-jelly="wide" to={`/club/login?from=${encodeURIComponent(redirectTo)}`}>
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
