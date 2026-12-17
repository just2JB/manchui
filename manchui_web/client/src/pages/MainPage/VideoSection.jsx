import { useCallback, useState } from "react";
import { VIDEO_GROUPS } from "../../constants/clubVideos";
import { Reveal, RevealGroup, RevealItem, HudLabel } from "../../components/Reveal/Reveal";
import VideoPlayer from "./VideoPlayer";
import "./VideoSection.css";

/** 공연을 골랐을 때: 대표 장면만 보여 주고 아직 틀지 않는다 */
const pick = (group, show = group.shows[0]) => ({
  group,
  show,
  videoId: show.videos[show.cover ?? 0].id,
  turn: 0, // 새로 틀 때마다 늘어난다 (0이면 안 틂)
});

/** 같은 해 공연을 한 줄로 묶는다 */
const byYear = (shows) => {
  const years = new Map();
  for (const show of shows) years.set(show.year, [...(years.get(show.year) ?? []), show]);
  return [...years];
};

/** 영상 보기: 종류 → 공연을 고르면 그 재생목록이 나오고, 곡을 누르면 그 자리에서 튼다 */
const VideoSection = ({ index }) => {
  const [{ group, show, videoId, turn }, setState] = useState(() => pick(VIDEO_GROUPS[0]));
  const showName = `${show.year} ${show.name}`;
  const song = show.videos.find(({ id }) => id === videoId);

  const play = (id) => setState((prev) => ({ ...prev, videoId: id, turn: prev.turn + 1 }));
  // 재생목록이 다음 곡으로 넘어가면 곡 목록의 표시도 따라간다
  const follow = useCallback(
    (id) => setState((prev) => (prev.videoId === id ? prev : { ...prev, videoId: id })),
    [],
  );

  return (
    <section className="videos" id="videos">
      <div className="videos-inner">
        <div className="videos-pick">
          <HudLabel index={index}>VIDEO</HudLabel>
          <Reveal as="h2" variant="wipe" delay={0.1} className="videos-heading">영상 보기</Reveal>
          <Reveal variant="up" delay={0.2} className="videos-groups" role="group" aria-label="공연 종류">
            {VIDEO_GROUPS.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={item === group}
                onClick={() => setState((prev) => (prev.group === item ? prev : pick(item)))}
              >
                {item.name}
              </button>
            ))}
          </Reveal>
          <RevealGroup as="ul" key={group.id} className="videos-shows" stagger={0.05} delay={0.1} aria-label={`${group.name} 공연`}>
            {byYear(group.shows).map(([year, shows]) => (
              <RevealItem as="li" key={year} className={year === show.year ? "is-on" : undefined}>
                <span className="videos-year">{year}</span>
                <span className="videos-names">
                  {shows.map((item) => (
                    <button
                      type="button"
                      key={item.playlistId}
                      aria-pressed={item === show}
                      aria-label={`${year} ${item.name}`}
                      onClick={() => setState((prev) => (prev.show === item ? prev : pick(group, item)))}
                    >
                      {item.name}
                    </button>
                  ))}
                </span>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>

        <Reveal variant="up" delay={0.2} amount={0.15} className="videos-watch">
          <VideoPlayer
            videoId={videoId}
            playlistId={show.playlistId}
            label={`${showName} ${song?.title ?? ""}`}
            turn={turn}
            onPlay={() => play(videoId)}
            onNext={follow}
          />
          <ul className="videos-songs" key={show.playlistId} aria-label={`${showName} 영상`}>
            {show.videos.map(({ id, title }, i) => (
              <li key={id} style={{ "--i": i }}>
                <button type="button" aria-pressed={id === videoId} onClick={() => play(id)}>
                  {title}
                </button>
              </li>
            ))}
          </ul>
          <a
            className="pubLink"
            href={`https://www.youtube.com/playlist?list=${show.playlistId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            유튜브에서 보기 <span className="pubLink__arrow pubLink__arrow--out" aria-hidden="true">↗</span>
          </a>
        </Reveal>
      </div>
    </section>
  );
};

export default VideoSection;
