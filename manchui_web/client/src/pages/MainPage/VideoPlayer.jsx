import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import PreviewRuler from "./PreviewRuler";
import "./VideoPlayer.css";

const YOUTUBE_PLAYER = "https://www.youtube-nocookie.com";
/** 마지막으로 튼 유튜브 화면: 다른 칸에서 새로 틀면 이쪽은 멈춘다 */
let lastFrame = null;

/** 유튜브가 만들어 둔 그림 크기, 큰 것부터 (예전 영상에는 큰 그림이 없다) */
const POSTER_SIZES = ["maxresdefault", "sddefault", "hqdefault"];
const posterUrl = (id, size) => `https://i.ytimg.com/vi/${id}/${size}.jpg`;

/** 유튜브 화면. 재생목록이 다음 곡으로 넘어가면 onNext(영상번호) 로 알린다 */
const Frame = ({ videoId, playlistId, title, onNext }) => {
  const ref = useRef(null);
  const [startId] = useState(videoId); // 다음 곡으로 넘어가도 주소는 그대로 (바꾸면 화면이 다시 열린다)
  const [grow, setGrow] = useState(1); // 크롬의 휴대폰 보기에서만 1이 아니다

  useEffect(() => {
    if (!onNext) return undefined;
    const onMessage = (event) => {
      if (event.origin !== YOUTUBE_PLAYER || event.source !== ref.current?.contentWindow) return;
      let nowId;
      try {
        nowId = JSON.parse(event.data)?.info?.videoData?.video_id;
      } catch {
        return;
      }
      if (nowId) onNext(nowId);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onNext]);

  const tell = (frame, message) => frame?.contentWindow?.postMessage(JSON.stringify(message), YOUTUBE_PLAYER);

  return (
    <>
      <iframe
        ref={ref}
        className={grow === 1 ? undefined : "is-grown"}
        style={grow === 1 ? undefined : { "--grow": grow }}
        src={`${YOUTUBE_PLAYER}/embed/${startId}?list=${playlistId}&autoplay=1&rel=0&playsinline=1&enablejsapi=1`}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        // 유튜브는 어느 사이트에서 트는지 알아야 재생해 준다
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => {
          if (lastFrame !== ref.current) tell(lastFrame, { event: "command", func: "pauseVideo", args: "" });
          lastFrame = ref.current;
          tell(ref.current, { event: "listening" }); // 어떤 곡을 트는 중인지 알려 달라고 한다
        }}
      />
      <PreviewRuler onMeasure={setGrow} />
    </>
  );
};

/** 영상 그림. 바뀌면 빨간 선이 지나가며 새 그림이 드러난다 */
const Poster = ({ videoId }) => {
  const [shownId, setShownId] = useState(videoId); // 다 드러난 그림
  const [loadedId, setLoadedId] = useState(null);
  const calm = useReducedMotion(); // 움직임 줄이기: 바로 바꾼다
  const changing = !calm && shownId !== videoId;

  const image = (id) => (
    <img
      src={posterUrl(id, POSTER_SIZES[0])}
      alt=""
      width="1280"
      height="720"
      // 처음 그림은 가까이 왔을 때 받는다. 바뀌는 그림은 가려져 있어서 바로 받으라고 해야 받는다
      loading={changing ? "eager" : "lazy"}
      decoding="async"
      onLoad={({ currentTarget: img }) => {
        // 그 크기가 없으면 유튜브는 오류 대신 폭 120px 짜리 회색 그림을 준다: 가려 두고 한 단계 작은 것을 받는다
        const smaller = POSTER_SIZES[POSTER_SIZES.findIndex((size) => img.src.includes(size)) + 1];
        const missing = img.naturalWidth <= 120 && smaller;
        img.style.visibility = missing ? "hidden" : "";
        if (missing) img.src = posterUrl(id, smaller);
        else setLoadedId(id);
      }}
    />
  );

  return (
    <>
      {changing ? <span key={shownId}>{image(shownId)}</span> : null}
      <span
        key={videoId}
        className={changing ? `is-next ${loadedId === videoId ? "is-ready" : ""}` : undefined}
        onAnimationEnd={() => setShownId(videoId)}
      >
        {image(videoId)}
      </span>
    </>
  );
};

/**
 * 유튜브 재생목록 영상 한 칸. 누르기 전에는 그림만 두고 (유튜브 화면은 무겁다), 누르면 그 자리에서 튼다.
 * turn: 0이면 그림만. 값이 바뀔 때마다 videoId 부터 새로 튼다
 */
const VideoPlayer = ({ videoId, playlistId, label, turn, onPlay, onNext }) => (
  <div className="videoPlayer">
    {turn ? (
      <Frame key={turn} videoId={videoId} playlistId={playlistId} title={label} onNext={onNext} />
    ) : (
      <button type="button" onClick={onPlay} aria-label={`${label} 재생`}>
        <Poster videoId={videoId} />
        <span className="videoPlayer__play" aria-hidden="true" />
      </button>
    )}
  </div>
);

export default VideoPlayer;
