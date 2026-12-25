import { useNavigate } from "react-router-dom";
import { IoChevronBack } from "react-icons/io5";
import RoomSearch from "../../../components/RoomSearch/RoomSearch";
import NearbyRooms from "../Reservation/NearbyRooms";
import { useFindView } from "../Reservation/useFindView";
import { formatDateKey } from "../Team/teamCalendarUtils";
import "../Reservation/MyReservationCards.css";
import "./Mypage.css";

/** 마이페이지 · 연습실 찾기: 주변 연습실 목록과 빈 방 찾기 (예약 탭의 주변 연습실과 같다) */
const MypageRooms = () => {
  const nav = useNavigate();
  const { finding, findLink, closeFind } = useFindView();
  return (
    <div className="mypageHub myRes">
      <header className="myRes__top">
        <button
          type="button"
          className="myRes__back"
          onClick={() => (finding ? closeFind() : nav("/club/mypage"))}
          aria-label={finding ? "연습실 목록으로" : "마이페이지로"}
        >
          <IoChevronBack aria-hidden />
        </button>
        <h1 className="myRes__title">{finding ? "빈 방 찾기" : "연습실 찾기"}</h1>
      </header>
      {finding ? (
        <RoomSearch todayKey={formatDateKey(new Date())} clubLink={(date) => `/club/reservation?date=${date}`} />
      ) : (
        <NearbyRooms findLink={findLink} />
      )}
    </div>
  );
};

export default MypageRooms;
