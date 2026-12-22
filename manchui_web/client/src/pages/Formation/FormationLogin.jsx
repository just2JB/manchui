import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { IoEyeOffOutline, IoEyeOutline } from "react-icons/io5";
import { getKakaoLoginUrl, loginClubRoom } from "../../api/auth";
import { getKeepLogin } from "../../api/keepLogin";
import KeepLoginCheck from "../../components/KeepLoginCheck";
import { useAuth } from "../../context/AuthContext";
import { safeInternalPath } from "../../utils/safeInternalPath";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";
import LoginStage from "./LoginStage";

/**
 * 대형 서비스 로그인. 계정은 동아리방과 같다 (이메일 · 카카오).
 * 가입은 동아리방에서 한다.
 */
const FormationLogin = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, sessionReady, setUser } = useAuth();
  const redirectTo = useMemo(() => {
    const p = safeInternalPath(searchParams.get("from"), "/formation");
    return p.startsWith("/formation/login") ? "/formation" : p;
  }, [searchParams]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [keepLogin, setKeepLogin] = useState(getKeepLogin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 이미 로그인돼 있으면 바로 들어간다
  useEffect(() => {
    if (sessionReady && user) navigate(redirectTo, { replace: true });
  }, [sessionReady, user, navigate, redirectTo]);

  const submit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await loginClubRoom({ email: email.trim(), password, remember: keepLogin });
      setUser(data.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || "로그인에 실패했어요.");
    } finally {
      setBusy(false);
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
            <p className="fmAuth__sub">만취 동아리 계정으로 로그인</p>
          </div>
        </div>

        <form className="fmAuth__form" onSubmit={submit} noValidate>
          <label className="fmAuth__field">
            <span>이메일</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoFocus
            />
          </label>
          <label className="fmAuth__field">
            <span>비밀번호</span>
            <div className="fmAuth__pw">
              <input
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="fmAuth__eye"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "비밀번호 숨기기" : "비밀번호 보기"}
              >
                {showPw ? <IoEyeOffOutline aria-hidden /> : <IoEyeOutline aria-hidden />}
              </button>
            </div>
          </label>
          <KeepLoginCheck checked={keepLogin} onChange={setKeepLogin} disabled={busy} />
          {error ? (
            <p className="fmAuth__error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="fmAuth__primary" disabled={busy}>
            {busy ? "로그인 중…" : "로그인"}
          </button>
        </form>

        <div className="fmAuth__or" aria-hidden="true">
          <span>또는</span>
        </div>
        <button
          type="button"
          className="fmAuth__kakao"
          onClick={() => {
            window.location.href = getKakaoLoginUrl(redirectTo, keepLogin);
          }}
        >
          카카오로 로그인
        </button>

        <p className="fmAuth__foot">
          계정이 없나요? <Link to={`/club/login?from=${encodeURIComponent(redirectTo)}`}>동아리방에서 가입하기</Link>
        </p>
      </div>
    </main>
  );
};

export default FormationLogin;
