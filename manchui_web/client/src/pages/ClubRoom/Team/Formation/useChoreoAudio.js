import { useEffect, useRef, useState } from "react";
import { fetchAudioUrl } from "../../../../api/assetsApi";
import { SyncPlayer, getAudioContext } from "./syncPlayer";

/**
 * 안무에 연결된 팀 음원을 불러온다. <audio> 로 바로 쓸 수 있게 하고, 뒤에서 통째로 받아 풀면
 * 메트로놈과 같은 시계(Web Audio)로 튼다 (syncPlayer.js).
 * 재생 주소는 1시간짜리 서명 주소라, 재생 중 오류가 나면 한 번 새 주소로 다시 받는다.
 * @returns {{ audio: SyncPlayer|null, status: "none"|"loading"|"ready"|"error", durationMs: number }}
 */
export default function useChoreoAudio(assetId) {
  const playerRef = useRef(null);
  if (!playerRef.current && typeof Audio !== "undefined") playerRef.current = new SyncPlayer();
  const [state, setState] = useState({ status: "none", durationMs: 0, assetId: null });
  // 음원을 다 풀어서 메트로놈과 같은 시계로 틀 수 있나
  const [synced, setSynced] = useState(false);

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
    let retried = false;
    setState({ status: "loading", durationMs: 0, assetId });

    const load = async () => {
      try {
        const url = await fetchAudioUrl(assetId);
        if (cancelled) return;
        audio.src = url;
        audio.load();
        // 뒤에서 통째로 받아 풀기 (실패하면 <audio> 로만 튼다)
        void decodeFor(url);
      } catch {
        if (!cancelled) setState({ status: "error", durationMs: 0, assetId });
      }
    };
    let decoded = false;
    const decodeFor = async (url) => {
      if (decoded) return;
      try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.arrayBuffer();
        const buffer = await new Promise((resolve, reject) => {
          const p = ctx.decodeAudioData(data, resolve, reject);
          if (p && typeof p.then === "function") p.then(resolve, reject);
        });
        if (cancelled || decoded) return;
        decoded = true;
        player.setBuffer(buffer);
        setSynced(Boolean(player.engine));
      } catch {
        // CORS · 메모리 부족 등: <audio> 로만
      }
    };
    const onMeta = () => {
      if (cancelled) return;
      const duration = Number.isFinite(audio.duration) ? audio.duration * 1000 : 0;
      setState({ status: "ready", durationMs: duration, assetId });
    };
    const onError = () => {
      if (cancelled || !audio.getAttribute("src")) return;
      if (!retried) {
        retried = true;
        const at = audio.currentTime;
        void load().then(() => {
          if (!cancelled && at) audio.currentTime = at;
        });
        return;
      }
      setState({ status: "error", durationMs: 0, assetId });
    };
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("error", onError);
    void load();

    return () => {
      cancelled = true;
      player.pause();
      player.setBuffer(null);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onError);
    };
  }, [assetId]);

  // 화면을 떠나면 소리를 끈다
  useEffect(
    () => () => {
      playerRef.current?.pause();
    },
    [],
  );

  return { audio: playerRef.current, status: state.status, durationMs: state.durationMs, synced };
}
