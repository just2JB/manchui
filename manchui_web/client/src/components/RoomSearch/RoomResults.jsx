import { IoOpenOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import { timeLabel } from "./roomTime";
import "./RoomSearch.css";

const STATUS_LABEL = {
  free: "비어 있음",
  busy: "예약 있음",
  unknown: "확인 못 함",
  unlinked: "연결 안 됨",
};

const won = (value) => `${value.toLocaleString("ko-KR")}원`;

/** 1797787788000 → "12/21 02:29" */
const stampLabel = (time) =>
  new Date(time).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).replace(/^(\d+)\.\s*(\d+)\.\s*/, "$1/$2 ");

function RoomRow({ room, busy, onAssign, pickedPlace, clubLink }) {
  return (
    <li className="roomFinder__row" data-status={room.status}>
      <div className="roomFinder__name">
        <strong>{room.place}</strong>
        {room.note ? <small>{room.note}</small> : null}
      </div>
      <span className="roomFinder__meta">
        {room.source === "club" ? "무료" : room.capacity ? `${room.capacity}명` : "정원 모름"}
        {room.totalCost ? ` · ${won(room.totalCost)}` : ""}
      </span>
      <div className="roomFinder__state">
        <span className="roomFinder__badge">{STATUS_LABEL[room.status]}</span>
        {room.otherTimes.length > 0 ? (
          <small>{room.otherTimes.map(timeLabel).join(", ")}는 비어 있음</small>
        ) : null}
        {room.bookedBy?.length > 0 ? <small>{room.bookedBy.join(", ")} 예약</small> : null}
        {room.updatedAt ? <small>채널 소식 {stampLabel(room.updatedAt)} 기준</small> : null}
        {room.takenBy.length > 0 ? <small>{room.takenBy.join(", ")} 배정됨</small> : null}
      </div>
      <div className="roomFinder__actions">
        {room.source === "club" ? (
          // 고르는 화면에서는 아직 저장하지 않은 장소가 사라지지 않게 새 탭으로 연다
          <Link className="roomFinder__link" to={clubLink} target={pickedPlace === undefined ? undefined : "_blank"}>
            동방 예약
          </Link>
        ) : room.bookingUrl ? (
          <a className="roomFinder__link" href={room.bookingUrl} target="_blank" rel="noopener noreferrer">
            {room.source === "kakao" ? "카카오톡 채널" : "예약 페이지"}
            <IoOpenOutline aria-hidden />
          </a>
        ) : null}
        {onAssign && room.status !== "busy" ? (
          <button
            type="button"
            className="roomFinder__assign"
            onClick={() => onAssign(room.place)}
            disabled={busy || pickedPlace === room.place}
          >
            {pickedPlace === undefined ? "배정" : pickedPlace === room.place ? "선택됨" : "선택"}
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * 빈 방 찾기 결과. 관리자의 연습별 찾기, 팀의 연습 수정, 직접 검색(관리자 · 부원)이 같이 쓴다.
 * takenBy(place): 같은 시간에 그 방을 이미 배정받은 우리 팀 이름들. onAssign 이 없으면 배정 버튼을 숨긴다.
 * pickedPlace: 바로 배정하지 않고 고르기만 하는 화면에서 지금 고른 장소
 * clubLink: 동방을 예약할 화면. onOpenStudios(연습실 등록)가 없으면 연결 안 된 방도 보여 주지 않는다
 */
export default function RoomResults({
  state,
  people,
  busy,
  takenBy,
  onAssign,
  pickedPlace,
  onOpenStudios,
  clubLink,
}) {
  const { loading, data, error } = state;
  // 추천 순서는 서버가 정한다. 같은 시간에 우리 다른 팀이 쓰는 방만 뒤로 보낸다
  const rooms = (data?.rooms ?? [])
    .filter((room) => onOpenStudios || room.status !== "unlinked")
    .map((room) => ({ ...room, takenBy: takenBy?.(room.place) ?? [] }))
    .sort((a, b) => Number(a.takenBy.length > 0) - Number(b.takenBy.length > 0));
  const reasons = [...new Set(rooms.map((room) => room.reason).filter(Boolean))];

  return (
    <>
      {error ? <p className="roomFinder__message roomFinder__message--error">{error}</p> : null}
      {reasons.map((reason) => (
        <p key={reason} className="roomFinder__message roomFinder__message--error">
          {reason}
        </p>
      ))}
      {loading && !data ? <p className="roomFinder__message">찾는 중…</p> : null}

      {data?.studioCount === 0 && onOpenStudios ? (
        <p className="roomFinder__message">
          등록된 연습실이 없어요.
          <button type="button" className="aPlace__textBtn" onClick={onOpenStudios}>
            연습실 등록
          </button>
        </p>
      ) : data && rooms.every((room) => room.source === "club") ? (
        <p className="roomFinder__message">{people}명이 들어가는 외부 연습실이 없어요.</p>
      ) : null}

      {rooms.length > 0 ? (
        <ul className="roomFinder__list" data-loading={loading || undefined}>
          {rooms.map((room) => (
            <RoomRow
              key={room.place}
              room={room}
              busy={busy}
              onAssign={onAssign}
              pickedPlace={pickedPlace}
              clubLink={clubLink}
            />
          ))}
        </ul>
      ) : null}
    </>
  );
}
