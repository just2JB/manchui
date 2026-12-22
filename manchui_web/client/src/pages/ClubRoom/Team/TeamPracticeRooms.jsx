import { useState } from "react";
import RoomResults from "../../../components/RoomSearch/RoomResults";
import { useRoomFind } from "../../../components/RoomSearch/useRoomFind";
import { parsePracticeHourRange } from "./practiceAvailabilityUtils";
import { formatDateKey } from "./teamCalendarUtils";

/** 연습 수정 창의 빈 방 찾기: 그 연습의 날짜 · 시간으로 찾고, 고른 방을 장소 칸에 넣는다 */
export default function TeamPracticeRooms({ dateKey, time, attendeeCount, place, busy, onPick }) {
  const [people, setPeople] = useState(String(Math.max(1, attendeeCount)));
  const [askedPeople, setAskedPeople] = useState(null);
  const { state, wait, find } = useRoomFind();
  const range = parsePracticeHourRange(time);

  const now = new Date();
  const todayKey = formatDateKey(now);
  const started = dateKey === todayKey && range && range.startHour <= now.getHours();
  if (!range || !dateKey || dateKey < todayKey || started) return null;

  const search = (event) => {
    event.preventDefault();
    setAskedPeople(Number(people));
    void find({
      date: dateKey,
      startHour: range.startHour,
      endHour: range.endHour + 1,
      people: Number(people),
    });
  };

  return (
    <div className="teamPracticeRooms">
      <form className="teamPracticeRooms__form" onSubmit={search}>
        <label className="teamPracticeRooms__people">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={people}
            onChange={(event) => setPeople(event.target.value)}
            aria-label="인원"
            required
          />
          명
        </label>
        <button type="submit" className="teamPracticeRooms__find" disabled={busy || state.loading || wait > 0}>
          {wait > 0 ? `${wait}초 뒤 가능` : "빈 방 찾기"}
        </button>
      </form>
      {askedPeople ? (
        <div className="roomFinder roomFinder--narrow" aria-live="polite" aria-busy={state.loading}>
          <RoomResults
            state={state}
            people={askedPeople}
            busy={busy}
            pickedPlace={place}
            onAssign={onPick}
            clubLink={`/club/reservation?date=${dateKey}`}
          />
        </div>
      ) : null}
    </div>
  );
}
