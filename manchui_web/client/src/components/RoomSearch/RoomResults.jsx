import { useEffect, useState } from "react";
import { IoCopyOutline, IoImageOutline, IoOpenOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import { studioPhotoSrc } from "../../api/studioApi";
import { perPerson } from "../../utils/roomRate";
import { timeLabel } from "./roomTime";
import "./RoomSearch.css";

const STATUS_LABEL = {
  free: "비어 있음",
  busy: "예약 있음",
  unknown: "확인 못 함",
  unlinked: "연결 안 됨",
};

const SHOES_LABEL = { yes: "실내화 있음", no: "실내화 없음" };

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

/** 문자로 예약하는 연습실: 날짜 · 시간 · 방 · 인원을 채운 문자를 복사한다 */
function CopyMessage({ text, className }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt("복사해 주세요", text);
    }
  };
  return (
    <button type="button" className={className} onClick={() => void copy()} title={text}>
      {copied ? "복사했어요" : "예약 문자 복사"}
      <IoCopyOutline aria-hidden />
    </button>
  );
}

function RoomCard({ room, people, time, busy, onAssign, pickedPlace, clubLink }) {
  /** 예약을 먼저 하고 장소를 정하게, 배정할 수 있는 방은 '예약하기'를 앞세운다 */
  const canAssign = Boolean(onAssign) && room.status !== "busy";
  const info = [SHOES_LABEL[room.indoorShoes], room.address].filter(Boolean).join(" · ");
  const photo = studioPhotoSrc({ _id: room.studioId, photoVersion: room.photoVersion });
  const each = perPerson(room.totalCost, people);
  const linkClass = canAssign ? "roomFinder__book" : "roomFinder__link";
  return (
    <li className="roomFinder__row" data-status={room.status}>
      <div className="roomFinder__photo">
        {photo ? <img src={photo} alt="" loading="lazy" /> : <IoImageOutline aria-hidden />}
      </div>
      <div className="roomFinder__body">
        <div className="roomFinder__title">
          <strong>
            {room.place}
            {room.recommended ? <span className="roomFinder__pick">추천</span> : null}
          </strong>
          <span className="roomFinder__badge">{room.status === "unlinked" && room.bookingMessage ? "문자로 확인" : STATUS_LABEL[room.status]}</span>
        </div>
        <span className="roomFinder__meta">
          {room.source === "club" ? "무료" : room.capacity ? `최대 ${room.capacity}명` : "정원 모름"}
        </span>
        {room.totalCost ? (
          <span className="roomFinder__price">
            {timeLabel(time)} <strong>{room.partner ? "제휴 " : ""}{won(room.totalCost)}</strong>
            {each ? ` · 1인당 ${won(each)}` : ""}
          </span>
        ) : null}
        {info ? <span className="roomFinder__meta">{info}</span> : null}
        {room.note ? <small>{room.note}</small> : null}
        {room.otherTimes.length > 0 ? (
          <small className="roomFinder__others">
            {room.otherTimes.map((other) => (
              <span key={other.startHour}>
                {timeLabel(other)}
                {other.totalCost ? ` ${won(other.totalCost)}` : ""}
              </span>
            ))}
            비어 있음
          </small>
        ) : null}
        {room.bookedBy?.length > 0 ? <small>{room.bookedBy.join(", ")} 예약</small> : null}
        {room.updatedAt ? <small>채널 소식 {stampLabel(room.updatedAt)} 기준</small> : null}
        {room.takenBy.length > 0 ? <small>{room.takenBy.join(", ")} 배정됨</small> : null}
      </div>
      <div className={`roomFinder__actions${canAssign ? " roomFinder__actions--assign" : ""}`}>
        {room.source === "club" ? (
          // 배정하던 화면으로 돌아와 이어서 하도록 새 탭으로 연다
          <Link className={linkClass} to={clubLink} target={onAssign ? "_blank" : undefined}>
            {canAssign ? "예약하기" : "동방 예약"}
          </Link>
        ) : room.bookingMessage && room.status !== "busy" ? (
          <CopyMessage text={room.bookingMessage} className={linkClass} />
        ) : room.bookingUrl ? (
          <a className={linkClass} href={room.bookingUrl} target="_blank" rel="noopener noreferrer">
            {canAssign ? "예약하기" : room.source === "kakao" ? "카카오톡 채널" : "예약 페이지"}
            <IoOpenOutline aria-hidden />
          </a>
        ) : null}
        {canAssign ? (
          <button
            type="button"
            className="roomFinder__assign"
            onClick={() => onAssign(room.place)}
            disabled={busy || pickedPlace === room.place}
          >
            {pickedPlace === room.place ? "선택됨" : "예약했어요"}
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
 * clubLink: 동방을 예약할 화면. onOpenStudios(연습실 등록)는 관리자 화면에만 준다. 없으면 연결 안 된 방과 예약 문자를 보여 주지 않는다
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
    .map((room) => ({
      ...room,
      // 예약 문자는 관리자 화면에서만
      bookingMessage: onOpenStudios ? room.bookingMessage : "",
      takenBy: takenBy?.(room.place) ?? [],
    }))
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
            <RoomCard
              key={room.place}
              room={room}
              people={data.people ?? people}
              time={data}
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
