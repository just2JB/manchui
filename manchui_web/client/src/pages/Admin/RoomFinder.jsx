import { useEffect, useState } from "react";
import { IoClose, IoOpenOutline } from "react-icons/io5";
import { findRooms } from "../../api/studioApi";
import "./RoomFinder.css";

const STATUS_LABEL = {
  free: "비어 있음",
  busy: "예약 있음",
  unknown: "확인 못 함",
  unlinked: "네이버 연결 안 됨",
};

const won = (value) => `${value.toLocaleString("ko-KR")}원`;
const timeLabel = ({ startHour, endHour }) => `${startHour}-${endHour}시`;

function RoomRow({ room, busy, onAssign }) {
  return (
    <li className="roomFinder__row" data-status={room.status}>
      <div className="roomFinder__name">
        <strong>{room.place}</strong>
        {room.note ? <small>{room.note}</small> : null}
      </div>
      <span className="roomFinder__meta">
        {room.capacity ? `${room.capacity}명` : "정원 모름"}
        {room.totalCost ? ` · ${won(room.totalCost)}` : ""}
      </span>
      <div className="roomFinder__state">
        <span className="roomFinder__badge">{STATUS_LABEL[room.status]}</span>
        {room.otherTimes.length > 0 ? (
          <small>{room.otherTimes.map(timeLabel).join(", ")}는 비어 있음</small>
        ) : null}
        {room.takenBy.length > 0 ? <small>{room.takenBy.join(", ")} 배정됨</small> : null}
      </div>
      <div className="roomFinder__actions">
        {room.bookingUrl ? (
          <a className="roomFinder__link" href={room.bookingUrl} target="_blank" rel="noopener noreferrer">
            예약 페이지
            <IoOpenOutline aria-hidden />
          </a>
        ) : null}
        {room.status !== "busy" ? (
          <button type="button" className="aPlace__apply" onClick={() => onAssign(room.place)} disabled={busy}>
            배정
          </button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * 연습 한 건의 날짜 · 시간 · 인원에 맞는 빈 방 찾기 (표에서 그 연습 바로 아래에 펼친다).
 * takenBy(place): 같은 시간에 그 방을 이미 배정받은 우리 팀 이름들
 */
export default function RoomFinder({ practice, busy, takenBy, onAssign, onClose, onOpenStudios }) {
  const { dateKey, range, memberCount } = practice;
  const startHour = range?.startHour;
  const endHour = range ? range.endHour + 1 : undefined;
  const [people, setPeople] = useState(Math.max(1, memberCount || 1));
  const [state, setState] = useState({ loading: true, data: null, error: "" });

  useEffect(() => {
    if (startHour === undefined) {
      setState({ loading: false, data: null, error: "연습 시간을 읽을 수 없어요." });
      return undefined;
    }
    if (people < 1) return undefined; // 인원을 지우고 새로 적는 중
    const controller = new AbortController();
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    // 인원을 고치는 동안에는 기다렸다가 한 번만 찾는다
    const timer = window.setTimeout(async () => {
      try {
        const data = await findRooms({ date: dateKey, startHour, endHour, people }, controller.signal);
        setState({ loading: false, data, error: "" });
      } catch (err) {
        if (controller.signal.aborted) return;
        setState({
          loading: false,
          data: null,
          error: err.response?.data?.message || "빈 방을 찾지 못했습니다.",
        });
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [dateKey, startHour, endHour, people]);

  const { loading, data, error } = state;
  // 추천 순서는 서버가 정한다. 같은 시간에 우리 다른 팀이 쓰는 방만 뒤로 보낸다
  const rooms = (data?.rooms ?? [])
    .map((room) => ({ ...room, takenBy: takenBy(room.place) }))
    .sort((a, b) => Number(a.takenBy.length > 0) - Number(b.takenBy.length > 0));
  const reasons = [...new Set(rooms.map((room) => room.reason).filter(Boolean))];

  return (
    <section className="roomFinder" aria-label="빈 방 찾기" aria-busy={loading}>
      <div className="roomFinder__head">
        <label className="roomFinder__people">
          인원
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={people || ""}
            onChange={(event) => setPeople(Math.min(200, Math.max(0, Number(event.target.value) || 0)))}
            onBlur={() => setPeople((value) => value || 1)}
          />
          명
        </label>
        {range ? <span className="roomFinder__when">{timeLabel({ startHour, endHour })}</span> : null}
        <button type="button" className="roomFinder__close" onClick={onClose} aria-label="빈 방 찾기 닫기">
          <IoClose aria-hidden />
        </button>
      </div>

      {error ? <p className="roomFinder__message roomFinder__message--error">{error}</p> : null}
      {reasons.map((reason) => (
        <p key={reason} className="roomFinder__message roomFinder__message--error">
          {reason}
        </p>
      ))}
      {loading && !data ? <p className="roomFinder__message">찾는 중…</p> : null}

      {data?.studioCount === 0 ? (
        <p className="roomFinder__message">
          등록된 연습실이 없어요.
          <button type="button" className="aPlace__textBtn" onClick={onOpenStudios}>
            연습실 등록
          </button>
        </p>
      ) : data && rooms.length === 0 ? (
        <p className="roomFinder__message">{people}명이 들어가는 방이 없어요.</p>
      ) : null}

      {rooms.length > 0 ? (
        <ul className="roomFinder__list" data-loading={loading || undefined}>
          {rooms.map((room) => (
            <RoomRow key={room.place} room={room} busy={busy} onAssign={onAssign} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
