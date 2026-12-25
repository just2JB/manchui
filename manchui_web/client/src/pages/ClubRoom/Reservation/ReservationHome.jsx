import { useSearchParams } from "react-router-dom";
import RoomSearch from "../../../components/RoomSearch/RoomSearch";
import GumTabs from "../GumTabs";
import { formatDateKey } from "../Team/teamCalendarUtils";
import Reservation from "./Reservation";
import "./Reservation.css";

const VIEWS = [
  { key: "club", label: "동아리방" },
  { key: "rooms", label: "주변 연습실" },
];

/** 예약 탭: 동아리방 예약과 주변 연습실 검색(?view=rooms). 주소에 두어 새로 고치거나 공유해도 같은 화면이 열린다 */
const ReservationHome = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "rooms" ? "rooms" : "club";

  return (
    <div className="reservation">
      <header className="reservation__titleRow">
        <h1 className="reservation__title">예약</h1>
      </header>
      <GumTabs
        className="reservation__views"
        role="group"
        aria-label="예약할 곳"
        active={VIEWS.findIndex(({ key }) => key === view)}
      >
        {VIEWS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            className="reservation__view"
            aria-pressed={view === key}
            onClick={() => setSearchParams(key === "rooms" ? { view: key } : {}, { replace: true })}
          >
            {label}
          </button>
        ))}
      </GumTabs>
      {view === "rooms" ? (
        <RoomSearch todayKey={formatDateKey(new Date())} clubLink={(date) => `/club/reservation?date=${date}`} />
      ) : (
        <Reservation />
      )}
    </div>
  );
};

export default ReservationHome;
