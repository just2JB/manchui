import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { fetchSessionUser, isKakaoAuthCallbackPath } from "../api/auth";
import { setAuthFailureHandler, serverUrl } from "../api/apiClient";
import {
  clearAccessToken,
  decodeJwtPayload,
  getAccessToken,
  keepTokenInMemory,
} from "../api/tokenStorage";

const AuthContext = createContext(null);

/**
 * 재방문 때 "확인 중…" 없이 바로 화면을 띄우려고, 화면에 필요한 사용자 정보만 저장해 둔다.
 * 저장된 정보는 지금 토큰의 사용자와 같을 때만 쓰고, 서버 확인은 뒤에서 한다.
 * 확인에 실패하면 로그아웃 상태로 바뀌어 로그인 화면으로 간다. 권한은 서버가 매번 다시 확인한다.
 */
const SNAPSHOT_KEY = "manchui.sessionUser.v1";

function toSnapshot(user) {
  return {
    _id: user._id,
    username: user.username,
    Identification: user.Identification,
    position: user.position,
    authProvider: user.authProvider,
    kakaoId: user.kakaoId ? true : null, // 연동 여부만
    avatarVersion: user.avatarVersion ?? null,
  };
}

function readSnapshot() {
  try {
    const snap = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || "null");
    if (!snap?._id) return null;
    const token = getAccessToken();
    // 토큰을 메모리에만 두면 새로 고친 뒤엔 없다: 저장된 사용자로 먼저 띄우고 refresh 쿠키로 확인한다
    if (!token) return keepTokenInMemory ? snap : null;
    const payload = decodeJwtPayload(token);
    return String(snap._id) === String(payload?.userId) ? snap : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [snapshot] = useState(readSnapshot);
  const [user, setUser] = useState(snapshot);
  /** 저장된 사용자가 있으면 바로 화면을 띄운다 (확인은 아래 verifySession 이 뒤에서) */
  const [sessionReady, setSessionReady] = useState(Boolean(snapshot));

  useEffect(() => {
    try {
      if (user?._id) localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(toSnapshot(user)));
      else localStorage.removeItem(SNAPSHOT_KEY);
    } catch {
      /* 저장 공간이 없으면 저장 없이 동작 */
    }
  }, [user]);

  const verifySession = useCallback(async () => {
    if (!serverUrl) {
      setSessionReady(true);
      return null;
    }
    if (
      typeof window !== "undefined" &&
      isKakaoAuthCallbackPath(window.location.pathname)
    ) {
      setSessionReady(true);
      return null;
    }
    const u = await fetchSessionUser();
    setUser(u);
    setSessionReady(true);
    return u;
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  useEffect(() => {
    setAuthFailureHandler(() => {
      setUser(null);
    });
    return () => setAuthFailureHandler(null);
  }, []);

  const logout = useCallback(() => {
    clearAccessToken();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      sessionReady,
      verifySession,
      logout,
    }),
    [user, sessionReady, verifySession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth는 AuthProvider 안에서만 사용할 수 있습니다.");
  }
  return ctx;
}
