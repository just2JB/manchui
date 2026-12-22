import { useEffect, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import { findRooms } from "../../api/studioApi";
import RoomResults from "./RoomResults";
import { timeLabel } from "./roomTime";
import "./RoomSearch.css";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const START_HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function dateLabel(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return `${m}/${d}(${WEEK[new Date(y, m - 1, d).getDay()]})`;
}

/**
 * 연습을 등록하지 않고 날짜 · 시간 · 인원을 직접 넣어 빈 방 찾기.
 * clubLink(date): 동방을 예약할 화면 주소
 * 관리자만: teamsUsing({ dateKey, range }, place) 같은 시간에 그 방을 배정받은 우리 팀 이름들, onOpenStudios
 */
export default function RoomSearch({ todayKey, clubLink, teamsUsing, onOpenStudios }) {
  const [date, setDate] = useState(todayKey);
  const [startHour, setStartHour] = useState(19);
  const [endHour, setEndHour] = useState(21);
  const [people, setPeople] = useState("");
  const [state, setState] = useState({ loading: false, data: null, error: "" });
  /** 지금 보이는 결과를 찾은 조건. 입력을 고쳐도 결과는 이 조건 그대로다 */
  const [asked, setAsked] = useState(null);
  const requestRef = useRef(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const changeStart = (hour) => {
    // 길이를 지키면서 옮긴다 (자정을 넘으면 24시까지)
    setEndHour(Math.min(24, hour + (endHour - startHour)));
    setStartHour(hour);
  };

  const search = async (event) => {
    event.preventDefault();
    requestRef.current?.abort();
    const query = { date, startHour, endHour, people: Number(people) };
    setAsked(query);
    if (date === todayKey && startHour <= new Date().getHours()) {
      setState({ loading: false, data: null, error: "이미 지난 시간이에요. 시작 시간을 바꿔 주세요." });
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    setState({ loading: true, data: null, error: "" });
    try {
      const data = await findRooms(query, controller.signal);
      if (!controller.signal.aborted) setState({ loading: false, data, error: "" });
    } catch (err) {
      if (controller.signal.aborted) return;
      setState({
        loading: false,
        data: null,
        error: err.response?.data?.message || "빈 방을 찾지 못했습니다.",
      });
    }
  };

  const close = () => {
    requestRef.current?.abort();
    setAsked(null);
    setState({ loading: false, data: null, error: "" });
  };

  return (
    <section className="roomSearch" aria-label="연습실 검색">
      <form className="roomSearch__form" onSubmit={search}>
        <label className="roomSearch__date">
          날짜
          <input type="date" value={date} min={todayKey} onChange={(event) => setDate(event.target.value)} required />
        </label>
        <label>
          시작
          <select value={startHour} onChange={(event) => changeStart(Number(event.target.value))}>
            {START_HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {hour}시
              </option>
            ))}
          </select>
        </label>
        <label>
          종료
          <select value={endHour} onChange={(event) => setEndHour(Number(event.target.value))}>
            {START_HOURS.slice(startHour).map((hour) => (
              <option key={hour + 1} value={hour + 1}>
                {hour + 1}시
              </option>
            ))}
          </select>
        </label>
        <label>
          인원
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={people}
            onChange={(event) => setPeople(event.target.value)}
            placeholder="명"
            required
          />
        </label>
        <button type="submit" className="roomSearch__submit" disabled={state.loading}>
          빈 방 찾기
        </button>
      </form>

      {asked ? (
        <div className="roomFinder" aria-live="polite" aria-busy={state.loading}>
          <div className="roomFinder__head">
            <span className="roomFinder__when">
              {dateLabel(asked.date)} {timeLabel(asked)} · {asked.people}명
            </span>
            <button type="button" className="roomFinder__close" onClick={close} aria-label="검색 결과 닫기">
              <IoClose aria-hidden />
            </button>
          </div>
          <RoomResults
            state={state}
            people={asked.people}
            takenBy={(place) =>
              teamsUsing?.(
                { dateKey: asked.date, range: { startHour: asked.startHour, endHour: asked.endHour - 1 } },
                place,
              )
            }
            onOpenStudios={onOpenStudios}
            clubLink={clubLink(asked.date)}
          />
        </div>
      ) : null}
    </section>
  );
}
