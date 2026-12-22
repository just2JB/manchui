import { useEffect, useMemo, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import ReservationCalendarFooter from "../../pages/ClubRoom/Reservation/ReservationCalendarFooter";
import ReservationCalendarSlide from "../../pages/ClubRoom/Reservation/ReservationCalendarSlide";
import ReservationDayTimeline from "../../pages/ClubRoom/Reservation/ReservationDayTimeline";
import ReservationMonthNav from "../../pages/ClubRoom/Reservation/ReservationMonthNav";
import { WEEK_LABELS, buildMonthGrid } from "../../pages/ClubRoom/Reservation/monthGrid";
import { useCalendarMonthSlide } from "../../pages/ClubRoom/Reservation/useCalendarMonthSlide";
import { useReservationNow } from "../../pages/ClubRoom/Reservation/useReservationLiveSync";
import "../../pages/ClubRoom/Reservation/Reservation.css";
import RoomResults from "./RoomResults";
import { pickHours, timeLabel } from "./roomTime";
import { useRoomFind } from "./useRoomFind";
import "./RoomSearch.css";

const MAX_PEOPLE = 200;
const NO_RESERVATIONS = [];
const NO_IDS = new Set();

const toDate = (dateKey) => {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** "2026-12-23" → "12월 23일 (수)" */
const dateLabel = (dateKey) => {
  const date = toDate(dateKey);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEK_LABELS[date.getDay()]})`;
};

/**
 * 연습을 등록하지 않고 빈 방 찾기: 달력에서 날짜, 시간 막대에서 시간을 고르고 인원을 적는다 (동방 예약과 같은 모양).
 * clubLink(date): 동방을 예약할 화면 주소
 * 관리자만: teamsUsing({ dateKey, range }, place) 같은 시간에 그 방을 배정받은 우리 팀 이름들, onOpenStudios
 */
export default function RoomSearch({ todayKey, clubLink, teamsUsing, onOpenStudios }) {
  const [date, setDate] = useState(todayKey);
  const [viewMonth, setViewMonth] = useState(() => toDate(todayKey));
  const [picked, setPicked] = useState([]);
  const [people, setPeople] = useState("");
  const { state, wait, find, clear } = useRoomFind();
  /** 지금 보이는 결과를 찾은 조건. 다시 골라도 결과는 이 조건 그대로다 */
  const [asked, setAsked] = useState(null);
  const resultRef = useRef(null);
  const now = useReservationNow();
  const slide = useCalendarMonthSlide(viewMonth, setViewMonth);
  const grid = useMemo(() => buildMonthGrid(viewMonth), [viewMonth]);

  const isToday = date === todayKey;
  const isPastHour = (hour) => isToday && hour <= new Date().getHours();
  // 고른 시간이 그새 지났으면 다시 고르게 한다
  const hours = picked.some(isPastHour) ? [] : picked;
  const range = hours.length > 0 ? { startHour: hours[0], endHour: hours[hours.length - 1] + 1 } : null;
  const count = Number(people);

  // 결과가 화면 아래에 있으면 보이는 데까지 내린다
  useEffect(() => {
    if (state.data || state.error) resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [state.data, state.error]);

  const step = (diff) => setPeople(String(Math.min(MAX_PEOPLE, Math.max(1, (count || 0) + diff))));

  const search = (event) => {
    event.preventDefault();
    if (!range || !count) return;
    const query = { date, ...range, people: count };
    setAsked(query);
    void find(query);
  };

  const close = () => {
    clear();
    setAsked(null);
  };

  const submitLabel = () => {
    if (!range) return "시간을 골라 주세요";
    if (!count) return "인원을 적어 주세요";
    if (state.loading) return "찾는 중…";
    if (wait > 0) return `${wait}초 뒤 가능`;
    return `${timeLabel(range)} 빈 방 찾기`;
  };

  return (
    <section className="roomSearch" aria-label="빈 방 찾기">
      <form className="roomSearch__form" onSubmit={search}>
        <section className="reservation__calendarSection" aria-label="날짜 고르기">
          <ReservationMonthNav
            viewMonth={viewMonth}
            slideDir={slide.slideDir}
            goPrevMonth={slide.goPrevMonth}
            goNextMonth={slide.goNextMonth}
            navigateToMonth={slide.navigateToMonth}
          />
          <ReservationCalendarSlide
            monthKey={slide.monthKey}
            slideDir={slide.slideDir}
            swipeHandlers={slide.swipeHandlers}
          >
            <div className="reservation__weekRow">
              {WEEK_LABELS.map((week, i) => (
                <span
                  key={week}
                  className={`reservation__weekCell${i === 0 ? " reservation__weekCell--sun" : ""}${i === 6 ? " reservation__weekCell--sat" : ""}`}
                >
                  {week}
                </span>
              ))}
            </div>
            <div className="reservation__dayGrid">
              {grid.map(({ key, date: day }) =>
                day ? (
                  <button
                    key={key}
                    type="button"
                    disabled={key < todayKey}
                    aria-pressed={key === date}
                    aria-label={dateLabel(key)}
                    className={`reservation__day${key === todayKey ? " reservation__day--today" : ""}${key === date ? " reservation__day--selected" : ""}${key < todayKey ? " reservation__day--past" : ""}`}
                    onClick={() => {
                      if (!slide.consumeClickAfterSwipe()) setDate(key);
                    }}
                  >
                    <span className="reservation__dayNum">{day.getDate()}</span>
                  </button>
                ) : (
                  <div key={key} className="reservation__dayEmpty" />
                ),
              )}
            </div>
          </ReservationCalendarSlide>
          <ReservationCalendarFooter
            onToday={() => {
              slide.goToToday();
              setDate(todayKey);
            }}
            isViewingTodayMonth={slide.isViewingTodayMonth}
          />
        </section>

        <section className="reservation__daySection" aria-label="시간과 인원 고르기">
          <div className="reservation__dayHead">
            <h2 className="reservation__sectionTitle">
              {dateLabel(date)}
              {isToday ? <span className="reservation__todayBadge">오늘</span> : null}
            </h2>
            {range ? <span className="reservation__dayCount">{timeLabel(range)}</span> : null}
          </div>
          <ReservationDayTimeline
            reservations={NO_RESERVATIONS}
            myIds={NO_IDS}
            isToday={isToday}
            now={now}
            selectable
            legend={false}
            selectedHours={hours}
            isHourBlocked={isPastHour}
            onSelectHour={(hour) => setPicked(pickHours(hours, hour))}
          />
          <div className="roomSearch__people">
            <span id="room-search-people">인원</span>
            <div className="reservation__numberWrap">
              <button
                type="button"
                className="reservation__numberBtn"
                aria-label="인원 한 명 줄이기"
                disabled={count <= 1}
                onClick={() => step(-1)}
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_PEOPLE}
                className="reservation__input reservation__input--numberCore"
                aria-labelledby="room-search-people"
                placeholder="몇 명"
                value={people}
                onChange={(event) => setPeople(event.target.value)}
              />
              <button
                type="button"
                className="reservation__numberBtn"
                aria-label="인원 한 명 늘리기"
                disabled={count >= MAX_PEOPLE}
                onClick={() => step(1)}
              >
                +
              </button>
            </div>
          </div>
          <button type="submit" className="roomSearch__submit" disabled={!range || !count || state.loading || wait > 0}>
            {submitLabel()}
          </button>
        </section>
      </form>

      {asked ? (
        <div className="roomFinder" ref={resultRef} aria-live="polite" aria-busy={state.loading}>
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
