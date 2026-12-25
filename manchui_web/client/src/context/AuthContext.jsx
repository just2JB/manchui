import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { fetchSessionUser, isKakaoAuthCallbackPath, logoutSession } from "../api/auth";
import { getKeepLogin, hasPendingLogout } from "../api/keepLogin";
import { setAuthFailureHandler, setSessionUserHandler, serverUrl } from "../api/apiClient";
import {
  clearAccessToken,
  clearTabToken,
  decodeJwtPayload,
  getAccessToken,
  keepTokenInMemory,
} from "../api/tokenStorage";
import { queryClient } from "../queries/queryClient";

export const AuthContext = createContext(null);

/**
 * 재방문 때 "확인 중…" 없이 바로 화면을 띄우려고, 화면에 필요한 사용자 정보만 저장해 둔다.
 * 저장된 정보는 지금 토큰의 사용자와 같을 때만 쓰고, 서버 확인은 뒤에서 한다.
 * 서버가 로그인이 끝났다고 답하면 로그아웃 상태로 바뀐다. 권한은 서버가 매번 다시 확인한다.
 * 로그인 유지를 안 골랐으면 sessionStorage 에 둬서 브라우저를 닫을 때 같이 지워지게 한다.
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

function writeSnapshot(user) {
  try {
    const keep = getKeepLogin();
    const [store, other] = keep ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    other.removeItem(SNAPSHOT_KEY);
    if (user?._id) store.setItem(SNAPSHOT_KEY, JSON.stringify(toSnapshot(user)));
    else store.removeItem(SNAPSHOT_KEY);
  } catch {
    /* 저장 공간이 없으면 저장 없이 동작 */
  }
}

function readSnapshot() {
  try {
    const snap = JSON.parse(
      sessionStorage.getItem(SNAPSHOT_KEY) || localStorage.getItem(SNAPSHOT_KEY) || "null",
    );
    if (!snap?._id || hasPendingLogout()) return null;
    const token = getAccessToken();
    // 토큰을 메모리에만 두면 새로 고친 뒤엔 없다: 저장된 사용자로 먼저 띄우고 refresh 쿠키로 확인한다
    if (!token) return keepTokenInMemory ? snap : null;
    const payload = decodeJwtPayload(token);
    return String(snap._id) === String(payload?.userId) ? snap : null;
  } catch {
    return null;
  }
}

const userIdOf = (user) => (user?._id ? String(user._id) : null);

/** 로그인한 사람이 바뀐 것을 다른 탭에 알린다 (로그인 유지를 안 골라 저장 정보가 탭마다 따로여도 전해지게) */
const SESSION_CHANNEL = "manchui.session";

export function AuthProvider({ children }) {
  const [snapshot] = useState(readSnapshot);
  const [user, setUserState] = useState(snapshot);
  /** 저장된 사용자가 있으면 바로 화면을 띄운다 (확인은 아래 verifySession 이 뒤에서) */
  const [sessionReady, setSessionReady] = useState(Boolean(snapshot));

  /** 서버에 닿지 않아 아직 확인하지 못했다 */
  const [unverified, setUnverified] = useState(false);

  const userId = userIdOf(user);
  /** 지금 이 탭의 사용자 (그려진 화면 기준) */
  const userIdRef = useRef(userId);
  useLayoutEffect(() => {
    userIdRef.current = userId;
  }, [userId]);
  /** 이 탭에서 마지막으로 로그인해 있던 사용자 (로그아웃해도 남긴다) */
  const lastUserIdRef = useRef(userId);
  const channelRef = useRef(null);

  useEffect(() => writeSnapshot(user), [user]);

  // 로그아웃하면 앞사람의 데이터를 지운다.
  // 다른 사람으로 바로 바뀌면(다른 탭에서 계정 변경) 떠 있는 화면이 새로 받게 clear 대신 reset
  useLayoutEffect(() => {
    if (!userId) {
      if (lastUserIdRef.current) queryClient.removeQueries();
      return;
    }
    const switched = lastUserIdRef.current && lastUserIdRef.current !== userId;
    lastUserIdRef.current = userId;
    if (switched) void queryClient.resetQueries();
  }, [userId]);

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
    // undefined: 서버에 닿지 않음. 저장된 사용자를 그대로 두고 연결되면 다시 확인한다
    setUnverified(u === undefined);
    if (u !== undefined) setUserState(u);
    setSessionReady(true);
    return u ?? null;
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  useEffect(() => {
    if (!unverified) return undefined;
    const retry = () => {
      if (document.visibilityState === "visible") void verifySession();
    };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", retry);
    return () => {
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [unverified, verifySession]);

  useEffect(() => {
    setAuthFailureHandler(() => {
      setUserState(null);
    });
    // 다른 탭에서 계정을 바꿨으면 새 토큰은 그 사람 것이다. 화면의 사용자도 맞춘다
    setSessionUserHandler((next) => {
      setUserState((prev) => (prev && userIdOf(prev) !== userIdOf(next) ? next : prev));
    });
    return () => {
      setAuthFailureHandler(null);
      setSessionUserHandler(null);
    };
  }, []);

  /**
   * 다른 탭에 알리는 것은 이 탭에서 직접 로그인 · 로그아웃 · 계정 삭제를 했을 때뿐이다.
   * 확인 · refresh 로 저절로 알게 된 변화까지 알리면, 새 계정을 받지 못한 탭(쿠키가 막힌 환경)이
   * 로그아웃을 알려 방금 로그인한 탭까지 로그아웃시킨다. 저절로 알게 된 변화는 다른 탭도 스스로 알게 된다.
   */
  const announce = useCallback((id) => {
    channelRef.current?.postMessage(id);
  }, []);

  // 다른 탭에서 로그아웃하거나 계정을 바꾸면 이 탭도 바로 다시 확인한다
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return undefined;
    const channel = new BroadcastChannel(SESSION_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event) => {
      if (!userIdRef.current || event.data === userIdRef.current) return;
      // 이 탭에만 남은 앞사람 토큰(메모리 · sessionStorage)을 버린다 (localStorage 토큰은 그 탭이 이미 바꿔 두었다)
      clearTabToken();
      // 로그아웃: 쿠키는 탭끼리 같으니 서버에 다시 묻지 않는다 (서버가 잠시 안 될 때도 로그아웃되게)
      if (event.data === null) {
        setUnverified(false);
        setUserState(null);
        return;
      }
      void verifySession();
    };
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, [verifySession]);

  /** 화면에서 쓰는 setUser: 다른 사람이 되면(로그인) 다른 탭에 알린다. 같은 사람의 정보 수정은 알리지 않는다 */
  const setUser = useCallback(
    (next) => {
      if (typeof next !== "function") {
        const nextId = userIdOf(next);
        if (nextId !== userIdRef.current) announce(nextId);
      }
      setUserState(next);
    },
    [announce],
  );

  /** 이 화면의 로그인 정보만 지운다 (계정 삭제처럼 서버가 이미 끝낸 경우) */
  const clearSession = useCallback(() => {
    clearAccessToken();
    setUserState(null);
    announce(null);
  }, [announce]);

  /** 로그아웃: 서버의 세션까지 끝낸다 */
  const logout = useCallback(async () => {
    await logoutSession();
    setUserState(null);
    announce(null);
  }, [announce]);

  const value = useMemo(
    () => ({
      user,
      setUser,
      sessionReady,
      verifySession,
      logout,
      clearSession,
    }),
    [user, setUser, sessionReady, verifySession, logout, clearSession],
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
