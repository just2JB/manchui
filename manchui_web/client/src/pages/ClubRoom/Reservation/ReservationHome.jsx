import { IoChevronBack } from "react-icons/io5";
import { useSearchParams } from "react-router-dom";
import RoomSearch from "../../../components/RoomSearch/RoomSearch";
import GumTabs from "../GumTabs";
import { formatDateKey } from "../Team/teamCalendarUtils";
import NearbyRooms from "./NearbyRooms";
import Reservation from "./Reservation";
import { useFindView } from "./useFindView";
import "./Reservation.css";

const VIEWS = [
  { key: "club", label: "동아리방" },
  { key: "rooms", label: "주변 연습실" },
];

/** 예약 탭: 동아리방 예약과 주변 연습실(?view=rooms). 주소에 두어 새로 고치거나 공유해도 같은 화면이 열린다 */
const ReservationHome = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "rooms" ? "rooms" : "club";
  const { finding, findLink, closeFind } = useFindView();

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
            data-spot={key === "rooms" ? "reserve-rooms" : view === "club" ? undefined : "reserve-club"}
            aria-pressed={view === key}
            onClick={() => setSearchParams(key === "rooms" ? { view: key } : {}, { replace: true })}
          >
            {label}
          </button>
        ))}
      </GumTabs>
      {view === "club" ? (
        <Reservation />
      ) : finding ? (
        <>
          <header className="nearRooms__top">
            <button type="button" onClick={closeFind} aria-label="연습실 목록으로">
              <IoChevronBack aria-hidden />
            </button>
            <h2>빈 방 찾기</h2>
          </header>
          <RoomSearch todayKey={formatDateKey(new Date())} clubLink={(date) => `/club/reservation?date=${date}`} />
        </>
      ) : (
        <NearbyRooms findLink={findLink} />
      )}
    </div>
  );
};

export default ReservationHome;
