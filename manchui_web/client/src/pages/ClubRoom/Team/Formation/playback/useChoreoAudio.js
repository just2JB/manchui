import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAudioUrl } from "../../../../../api/assetsApi";
import { SyncPlayer, getAudioContext } from "./syncPlayer";

/** 다시 받은 지 이만큼 안 지나 또 오류가 나면 그만둔다 (깨진 파일을 끝없이 받지 않게) */
const RELOAD_GAP_MS = 60_000;

/**
 * 안무에 연결된 팀 음원을 불러온다. <audio> 로 바로 쓸 수 있게 하고, 뒤에서 통째로 받아 풀면
 * 메트로놈과 같은 시계(Web Audio)로 튼다 (syncPlayer.js).
 * 재생 주소는 1시간짜리 서명 주소라, 재생 중 오류가 나면 새 주소로 다시 받는다.
 * @returns {{ audio: SyncPlayer|null, status: "none"|"loading"|"ready"|"error", durationMs: number,
 *   synced: boolean, getSource: () => Promise<AudioBuffer|string> }}
 */
export default function useChoreoAudio(assetId) {
  const playerRef = useRef(null);
  if (!playerRef.current && typeof Audio !== "undefined") playerRef.current = new SyncPlayer();
  const [state, setState] = useState({ status: "none", durationMs: 0, assetId: null });
  // 음원을 다 풀어서 메트로놈과 같은 시계로 틀 수 있나
  const [synced, setSynced] = useState(false);
  /** 지금 음원을 푸는 작업 (Promise<AudioBuffer|null>) */
  const decodeRef = useRef(null);

  useEffect(() => {
    const player = playerRef.current;
    const audio = player?.element;
    if (!audio) return undefined;
    player.pause();
    player.setBuffer(null);
    setSynced(false);
    if (!assetId) {
      audio.removeAttribute("src");
      audio.load();
      setState({ status: "none", durationMs: 0, assetId: null });
      return undefined;
    }

    let cancelled = false;
    const abort = new AbortController();
    let reloadedAt = 0; // 새 주소로 다시 받은 시각
    let loaded = false; // 지금 주소로 불러오기에 성공했나
    let decoding = null;
    setState({ status: "loading", durationMs: 0, assetId });

    /** 새 주소를 받아 <audio> 에 넣고, 뒤에서 통째로 풀기 시작한다. at: 다시 받을 때 이어서 틀 위치 (초) */
    const load = async (at = 0) => {
      let url;
      try {
        url = await fetchAudioUrl(assetId);
      } catch {
        if (!cancelled) setState({ status: "error", durationMs: 0, assetId });
        return null;
      }
      if (cancelled) return null;
      // 주소를 바꾸면 <audio> 가 멈추므로, 재생 중이었으면 이어서 튼다
      const resume = !audio.paused;
      audio.src = url;
      audio.load();
      if (at) audio.currentTime = at;
      if (resume) audio.play().catch(() => {});
      // 푸는 건 한 번이면 된다 (다시 받을 때는 앞에서 못 풀었을 때만)
      decoding = decoding ? decoding.then((buffer) => buffer ?? decode(url)) : decode(url);
      return decoding;
    };
    /** 통째로 받아 풀기. CORS · 메모리 부족 등으로 안 되면 null → <audio> 로만 튼다 */
    const decode = async (url) => {
      try {
        const ctx = getAudioContext();
        if (!ctx || cancelled) return null;
        const res = await fetch(url, { signal: abort.signal });
        if (!res.ok) return null;
        const data = await res.arrayBuffer();
        if (cancelled) return null;
        const buffer = await new Promise((resolve, reject) => {
          const p = ctx.decodeAudioData(data, resolve, reject);
          if (p && typeof p.then === "function") p.then(resolve, reject);
        });
        if (cancelled) return null;
        player.setBuffer(buffer);
        setSynced(Boolean(player.engine));
        return buffer;
      } catch {
        return null;
      }
    };
    const onMeta = () => {
      if (cancelled) return;
      loaded = true;
      const duration = Number.isFinite(audio.duration) ? audio.duration * 1000 : 0;
      setState({ status: "ready", durationMs: duration, assetId });
    };
    const onError = () => {
      if (cancelled || !audio.getAttribute("src")) return;
      // 주소는 만료될 때마다 다시 받는다
      const now = Date.now();
      if (!reloadedAt || (loaded && now - reloadedAt > RELOAD_GAP_MS)) {
        reloadedAt = now;
        loaded = false;
        void load(audio.currentTime);
        return;
      }
      setState({ status: "error", durationMs: 0, assetId });
    };
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("error", onError);
    decodeRef.current = load();

    return () => {
      cancelled = true;
      abort.abort();
      decodeRef.current = null;
      player.pause();
      player.setBuffer(null);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onError);
    };
  }, [assetId]);

  // 화면을 떠나면 소리를 끄고 받던 음원도 놓는다
  useEffect(
    () => () => {
      playerRef.current?.dispose();
    },
    [],
  );

  /** 박 분석 · 파형용 음원: 여기서 풀었거나 푸는 중이면 그것(AudioBuffer), 못 풀었으면 새로 받을 주소 */
  const getSource = useCallback(async () => {
    // 음원이 막 바뀐 참이면 위에서 새로 받기 시작한 다음에 본다
    await null;
    const decoding = decodeRef.current;
    const buffer = await decoding;
    if (buffer) return buffer;
    // 기다리는 사이 음원이 바뀌었거나 화면을 떠났으면 또 받지 않는다
    if (!decoding || decodeRef.current !== decoding) throw new Error("audio changed");
    return fetchAudioUrl(assetId);
  }, [assetId]);

  return { audio: playerRef.current, status: state.status, durationMs: state.durationMs, synced, getSource };
}
