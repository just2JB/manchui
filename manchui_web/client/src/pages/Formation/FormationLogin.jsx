import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { goSignIn } from "../../api/formationSession";
import { useAuth } from "../../context/AuthContext";
import { safeInternalPath } from "../../utils/safeInternalPath";
import AppInstall from "./AppInstall";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";
import LoginStage from "./LoginStage";
import ProviderButton from "./ProviderButton";
import { useSignInProviders } from "./useSignInProviders";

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

  const [busy, setBusy] = useState(null); // "kakao" | "google" | "apple"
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
      setError("서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.");
      setBusy(null);
    }
  };

  return (
    <main className="fmAuth">
      <LoginStage />
      <div className="fmAuth__card">
        <div className="fmAuth__brand">
          <FormationMark />
          <div>
            <h1 className="fmAuth__title">{SERVICE_NAME}</h1>
            <p className="fmAuth__sub">대형을 짜고, 재생하고, 같이 봐요</p>
          </div>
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
        {error ? (
          <p className="fmAuth__error" role="alert">
            {error}
          </p>
        ) : null}

        <p className="fmAuth__foot">
          <Link to={`/club/login?from=${encodeURIComponent(redirectTo)}`}>동아리 계정으로 이용하기</Link>
          <Link to="/formation/about">서비스 소개</Link>
          <Link to="/formation/privacy">개인정보 처리방침</Link>
        </p>
        <AppInstall />
      </div>
    </main>
  );
};

export default FormationLogin;
