import { useEffect, useRef, useState } from "react";
import { fetchAudioUrl } from "../../../../api/assetsApi";

/**
 * 안무에 연결된 팀 음원을 <audio> 하나로 불러온다.
 * 재생 주소는 1시간짜리 서명 주소라, 재생 중 오류가 나면 한 번 새 주소로 다시 받는다.
 * @returns {{ audio: HTMLAudioElement|null, status: "none"|"loading"|"ready"|"error", durationMs: number }}
 */
export default function useChoreoAudio(assetId) {
  const audioRef = useRef(null);
  if (!audioRef.current && typeof Audio !== "undefined") {
    audioRef.current = new Audio();
    audioRef.current.preload = "auto";
  }
  const [state, setState] = useState({ status: "none", durationMs: 0, assetId: null });

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    audio.pause();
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
      } catch {
        if (!cancelled) setState({ status: "error", durationMs: 0, assetId });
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
      audio.pause();
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onError);
    };
  }, [assetId]);

  // 화면을 떠나면 소리를 끈다
  useEffect(
    () => () => {
      audioRef.current?.pause();
    },
    [],
  );

  return { audio: audioRef.current, status: state.status, durationMs: state.durationMs };
}
