import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { fetchJoinConfig, normalizeJoinConfigPayload } from "../api/joinConfigApi";
import { serverUrl } from "../api/apiClient";

const defaultJoinConfig = {
  formOpen: true,
  currentGeneration: null,
  siteRestricted: false,
  assistantEnabled: true,
  president: { name: "", contact: "", major: "" },
  clubRoomRules: [],
  history: [],
};

const AppSettingsContext = createContext(null);

/**
 * 사이트 설정은 거의 바뀌지 않아서, 마지막으로 받은 값을 브라우저에 두고 바로 쓴다.
 * 새 값은 뒤에서 받아 바꾼다 (재방문 때 설정 로딩 스피너가 뜨지 않게).
 */
const CACHE_KEY = "manchui.joinConfig.v1";

function readCachedJoinConfig() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? normalizeJoinConfigPayload(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeCachedJoinConfig(config) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(config));
  } catch {
    /* 저장 공간이 없거나 막혀 있으면 캐시 없이 동작 */
  }
}

export function AppSettingsProvider({ children }) {
  const [cached] = useState(readCachedJoinConfig);
  const [joinConfig, setJoinConfig] = useState(cached ?? defaultJoinConfig);
  /** 쓸 수 있는 설정이 있는지 (캐시 포함) */
  const [joinConfigLoaded, setJoinConfigLoaded] = useState(Boolean(cached));
  const [fetching, setFetching] = useState(false);
  /** 이번 방문에서 서버 값을 받았는지 */
  const fetchedRef = useRef(false);
  const loadPromiseRef = useRef(null);
  const joinConfigRef = useRef(joinConfig);
  joinConfigRef.current = joinConfig;

  const ensureJoinConfigLoaded = useCallback(async ({ force = false } = {}) => {
    if (!serverUrl) {
      setJoinConfigLoaded(true);
      return defaultJoinConfig;
    }

    if (!force && fetchedRef.current) {
      return joinConfigRef.current;
    }

    if (!force && loadPromiseRef.current) {
      return loadPromiseRef.current;
    }

    setFetching(true);
    const promise = (async () => {
      try {
        const next = await fetchJoinConfig();
        setJoinConfig(next);
        setJoinConfigLoaded(true);
        fetchedRef.current = true;
        writeCachedJoinConfig(next);
        return next;
      } catch {
        return null;
      } finally {
        setFetching(false);
        loadPromiseRef.current = null;
      }
    })();

    loadPromiseRef.current = promise;
    return promise;
  }, []);

  const refreshJoinConfig = useCallback(async () => {
    loadPromiseRef.current = null;
    return ensureJoinConfigLoaded({ force: true });
  }, [ensureJoinConfigLoaded]);

  /** 화면을 막는 로딩: 캐시도 없이 처음 받는 중일 때만 */
  const joinConfigLoading = fetching && !joinConfigLoaded;

  const value = useMemo(
    () => ({
      joinConfig,
      joinConfigLoading,
      joinConfigLoaded,
      ensureJoinConfigLoaded,
      refreshJoinConfig,
      siteRestricted: joinConfig.siteRestricted,
      assistantEnabled: joinConfig.assistantEnabled,
    }),
    [
      joinConfig,
      joinConfigLoading,
      joinConfigLoaded,
      ensureJoinConfigLoaded,
      refreshJoinConfig,
    ],
  );

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error("useAppSettings는 AppSettingsProvider 안에서만 사용할 수 있습니다.");
  }
  return ctx;
}
