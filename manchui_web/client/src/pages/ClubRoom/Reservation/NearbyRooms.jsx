import { IoImageOutline, IoOpenOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import { studioPhotoSrc } from "../../../api/studioApi";
import { SHOES_LABEL, recommendLabel } from "../../../components/RoomSearch/roomLabels";
import { isClubInitialLoading, isClubLoadFailed, useNearbyStudiosQuery } from "../../../queries/useClubQueries";
import { rateLabel } from "../../../utils/roomRate";
import FindSketch from "./FindSketch";
import "./NearbyRooms.css";

const BOOKING_LABEL = { naver: "네이버 예약", kakao: "카카오톡 채널" };

/** 빈 방 찾기가 하는 일 */
const FIND_FACTS = [
  ["찾는 곳", "동아리방, 네이버 예약이나 카카오톡 채널로 예약받는 연습실"],
  ["요금", "전체 금액과 1인당 금액"],
  ["찬 방", "가까운 다른 빈 시간"],
  ["예약", "연습실 예약 페이지에서 직접"],
];

function FindPanel({ findLink }) {
  return (
    <section className="nearRooms__find" aria-labelledby="near-rooms-find">
      <h2 id="near-rooms-find">빈 방 찾기</h2>
      <p>날짜, 시간, 인원에 맞는 빈 방을 한 번에 찾아요.</p>
      <FindSketch />
      <dl>
        {FIND_FACTS.map(([name, text]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <Link className="nearRooms__go" data-spot="rooms-find" {...findLink}>
        날짜와 시간 고르기
      </Link>
    </section>
  );
}

function Room({ studio, room, withPhoto }) {
  const photo = studioPhotoSrc({ _id: studio._id, photoVersion: room.photoVersion });
  const facts = [
    room.capacity ? `최대 ${room.capacity}명` : null,
    recommendLabel(room),
    room.indoorShoes === studio.indoorShoes ? null : SHOES_LABEL[room.indoorShoes],
  ].filter(Boolean);
  return (
    <li className="nearRoom">
      {withPhoto ? (
        <span className="nearRoom__photo">
          {photo ? <img src={photo} alt="" loading="lazy" /> : <IoImageOutline aria-hidden />}
        </span>
      ) : null}
      <div className="nearRoom__text">
        <div className="nearRoom__title">
          <strong>{room.name}</strong>
          <span>{rateLabel(room)}</span>
        </div>
        {facts.length > 0 ? <span className="nearRoom__more">{facts.join(" · ")}</span> : null}
        {room.note ? <span className="nearRoom__more">{room.note}</span> : null}
      </div>
    </li>
  );
}

function Studio({ studio }) {
  const { name, address, source, bookingUrl, rooms } = studio;
  const photo = studioPhotoSrc(studio);
  return (
    <section className="nearStudio" aria-label={name}>
      {photo ? <img className="nearStudio__photo" src={photo} alt="" loading="lazy" /> : null}
      <header className="nearStudio__head">
        <h2>{name}</h2>
        {bookingUrl ? (
          <a className="nearStudio__book" href={bookingUrl} target="_blank" rel="noopener noreferrer">
            {BOOKING_LABEL[source]}
            <IoOpenOutline aria-hidden />
          </a>
        ) : source === "text" ? (
          <span className="nearStudio__by">임원진을 통해 예약</span>
        ) : null}
        <p>
          <a
            href={`https://map.naver.com/p/search/${encodeURIComponent(address || name)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {address || "지도에서 찾기"}
          </a>
          {studio.indoorShoes ? ` · ${SHOES_LABEL[studio.indoorShoes]}` : null}
        </p>
      </header>
      <ul>
        {rooms.map((room) => (
          <Room key={room.key} studio={studio} room={room} withPhoto={rooms.some(({ photoVersion }) => photoVersion)} />
        ))}
      </ul>
    </section>
  );
}

function StudioList() {
  const query = useNearbyStudiosQuery();
  if (isClubInitialLoading(query)) {
    return (
      <div className="nearRooms__list" aria-busy="true" aria-label="연습실을 불러오는 중">
        <div className="nearRooms__skeleton" />
        <div className="nearRooms__skeleton" />
      </div>
    );
  }
  if (isClubLoadFailed(query)) {
    return (
      <div className="nearRooms__message" role="alert">
        <p>연습실 목록을 불러오지 못했어요</p>
        <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? "불러오는 중…" : "다시 시도"}
        </button>
      </div>
    );
  }
  if (!query.data?.length) {
    return (
      <div className="nearRooms__message">
        <p>등록된 연습실이 없어요</p>
      </div>
    );
  }
  return (
    <div className="nearRooms__list">
      {query.data.map((studio) => (
        <Studio key={studio._id} studio={studio} />
      ))}
    </div>
  );
}

/** 주변 연습실: 빈 방 찾기가 하는 일과 연습실 목록 (예약 탭 · 마이페이지). findLink: useFindView 가 준다 */
export default function NearbyRooms({ findLink }) {
  return (
    <div className="nearRooms">
      <div className="nearRooms__body">
        <FindPanel findLink={findLink} />
        <StudioList />
      </div>
    </div>
  );
}
