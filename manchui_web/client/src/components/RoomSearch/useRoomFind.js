import { useCallback, useEffect, useRef, useState } from "react";
import { findRooms } from "../../api/studioApi";
import { useAuth } from "../../context/AuthContext";

/** 서버의 부원 요청 제한과 같은 값 (server/middleware/rateLimits.js) */
const MEMBER_WAIT_SECONDS = 10;
const IDLE = { loading: false, data: null, error: "" };

/** 부원은 10초에 한 번만 찾을 수 있다. 화면을 옮겨도 이어지게 화면 밖에 둔다 (임원진은 서버가 0 을 준다) */
let waitUntil = 0;
const watchers = new Set();
const secondsLeft = () => Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000));

function holdFind(seconds) {
  if (!(seconds > 0)) return;
  waitUntil = Date.now() + seconds * 1000;
  watchers.forEach((update) => update());
}

function useWaitSeconds() {
  const [left, setLeft] = useState(secondsLeft);
  useEffect(() => {
    const update = () => setLeft(secondsLeft());
    watchers.add(update);
    const timer = window.setInterval(update, 250);
    return () => {
      watchers.delete(update);
      window.clearInterval(timer);
    };
  }, []);
  return left;
}

/** 버튼을 눌러 빈 방 찾기. wait: 다시 찾을 수 있을 때까지 남은 초 */
export function useRoomFind() {
  const [state, setState] = useState(IDLE);
  const requestRef = useRef(null);
  const wait = useWaitSeconds();
  const { user } = useAuth();
  const limited = user?.position !== "임원진";

  useEffect(() => () => requestRef.current?.abort(), []);

  const find = useCallback(async (query) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const sentAt = Date.now();
    setState({ loading: true, data: null, error: "" });
    try {
      const data = await findRooms(query, controller.signal);
      holdFind(data.waitSeconds);
      if (!controller.signal.aborted) setState({ loading: false, data, error: "" });
    } catch (err) {
      if (controller.signal.aborted) {
        // 답을 받기 전에 닫아도 서버는 이미 한 번으로 셌다
        if (limited) holdFind(MEMBER_WAIT_SECONDS - (Date.now() - sentAt) / 1000);
        return;
      }
      holdFind(err.response?.data?.waitSeconds);
      setState({ loading: false, data: null, error: err.response?.data?.message || "빈 방을 찾지 못했습니다." });
    }
  }, [limited]);

  const clear = useCallback((error = "") => {
    requestRef.current?.abort();
    setState({ ...IDLE, error });
  }, []);

  return { state, wait, find, clear };
}
