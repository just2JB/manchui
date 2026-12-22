import { useEffect, useState } from "react";
import { IoClose } from "react-icons/io5";
import { findRooms } from "../../api/studioApi";
import RoomResults from "../../components/RoomSearch/RoomResults";
import { timeLabel } from "../../components/RoomSearch/roomTime";
import "./RoomFinder.css";

/**
 * 연습 한 건의 날짜 · 시간 · 인원에 맞는 빈 방 찾기 (표에서 그 연습 바로 아래에 펼친다).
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

  return (
    <section className="roomFinder" aria-label="빈 방 찾기" aria-busy={state.loading}>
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

      <RoomResults
        state={state}
        people={people}
        busy={busy}
        takenBy={takenBy}
        onAssign={onAssign}
        onOpenStudios={onOpenStudios}
        clubLink="/admin/reservation"
      />
    </section>
  );
}
