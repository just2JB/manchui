import React, { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { approveLinkRequest, fetchLinkRequest, PROVIDER_LABEL } from "../../../api/formationAccountApi";
import { useAuth } from "../../../context/AuthContext";
import { SERVICE_NAME } from "../../Formation/shell/formationBrand";
import "./FormationLink.css";

const LOGIN = `/club/login?from=${encodeURIComponent("/club/formation-link")}`;

/** 로그인하러 다녀오는 동안 잃지 않게 이 탭에 둔다 (카카오 로그인은 돌아올 주소의 길이를 제한한다) */
const REQUEST_KEY = "formation.linkRequest";

const messageOf = (error, fallback) => error?.response?.data?.message || fallback;

/**
 * 대형 서비스(앱 · 웹)에서 연 연동 화면: 대형 계정을 지금 로그인한 만취 계정과 잇는다.
 * 대형 서비스에는 만취라는 이름이 나오지 않으므로, 만취 계정으로 로그인하고 승인하는 일은 만취 웹인 여기서 한다.
 * 여기서는 승인만 하고, 대형 서비스로 돌아가야 연동이 끝난다.
 */
const FormationLink = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, sessionReady, logout } = useAuth();
  const fromApp = searchParams.get("request");
  const [request] = useState(() => {
    if (fromApp) sessionStorage.setItem(REQUEST_KEY, fromApp);
    return fromApp || sessionStorage.getItem(REQUEST_KEY) || "";
  });
  const [account, setAccount] = useState(null);
  const [returnUrl, setReturnUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const userId = user?._id;

  useEffect(() => {
    if (fromApp) setSearchParams({}, { replace: true });
  }, [fromApp, setSearchParams]);

  useEffect(() => {
    if (!userId) return undefined;
    let current = true;
    setError("");
    fetchLinkRequest(request)
      .then((next) => current && setAccount(next))
      .catch((err) => current && setError(messageOf(err, "연동 정보를 불러오지 못했어요.")));
    return () => {
      current = false;
    };
  }, [request, userId]);

  // 주소를 치우기 전에 로그인 화면으로 보내면, 뒤이은 주소 치우기가 그 이동을 취소해 빈 화면이 남는다
  if (!sessionReady || fromApp) {
    return (
      <div className="club-route-session-pending" aria-busy="true">
        확인 중…
      </div>
    );
  }
  if (!user) return <Navigate to={LOGIN} replace />;

  const approve = async () => {
    setBusy(true);
    setError("");
    try {
      const url = await approveLinkRequest(request);
      sessionStorage.removeItem(REQUEST_KEY);
      setReturnUrl(url);
      window.location.assign(url);
    } catch (err) {
      setError(messageOf(err, "연동하지 못했어요."));
    } finally {
      setBusy(false);
    }
  };

  const switchUser = async () => {
    await logout();
    navigate(LOGIN, { replace: true });
  };

  return (
    <main className="fmLink">
      <h1 className="fmLink__title">{returnUrl ? `${SERVICE_NAME}(으)로 돌아가 주세요` : "계정 연동"}</h1>
      <p className="fmLink__sub">
        {returnUrl ? "돌아가면 연동이 끝나요." : `${SERVICE_NAME} 계정을 만취 계정과 연동해요.`}
      </p>

      {returnUrl ? (
        <a className="fmLink__button fmLink__button--primary" href={returnUrl}>
          돌아가기
        </a>
      ) : (
        <>
          {account ? (
            <>
              <dl className="fmLink__pair">
                <div>
                  <dt>{SERVICE_NAME} 계정</dt>
                  <dd>
                    {account.name}
                    <small>{account.email || account.providers.map((name) => PROVIDER_LABEL[name]).join(" · ")}</small>
                  </dd>
                </div>
                <div>
                  <dt>만취 계정</dt>
                  <dd>
                    {user.username}
                    <small>{user.email}</small>
                  </dd>
                </div>
              </dl>
              <p className="fmLink__note">
                연동하면 {SERVICE_NAME}에서 만취 팀의 대형을 볼 수 있고, 두 계정의 내 대형이 함께 보여요. {SERVICE_NAME}{" "}
                계정이 내 것이 아니면 연동하지 마세요.
              </p>
            </>
          ) : null}
          {error ? (
            <p className="fmLink__error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="button" className="fmLink__button fmLink__button--primary" onClick={() => void approve()} disabled={busy || !account}>
            {busy ? "연동 중…" : "연동하기"}
          </button>
          <button type="button" className="fmLink__button" onClick={() => void switchUser()} disabled={busy}>
            다른 만취 계정으로 로그인
          </button>
        </>
      )}
    </main>
  );
};

export default FormationLink;
