import { useNavigate } from "react-router-dom";
import { IoChevronBack } from "react-icons/io5";
import RoomSearch from "../../../components/RoomSearch/RoomSearch";
import { formatDateKey } from "../Team/teamCalendarUtils";
import "../Reservation/MyReservationCards.css";
import "./Mypage.css";

/** 마이페이지 · 연습실 찾기: 동방과 외부 연습실의 빈 시간 */
const MypageRooms = () => {
  const nav = useNavigate();
  return (
    <div className="mypageHub myRes">
      <header className="myRes__top">
        <button type="button" className="myRes__back" onClick={() => nav("/club/mypage")} aria-label="마이페이지로">
          <IoChevronBack aria-hidden />
        </button>
        <h1 className="myRes__title">연습실 찾기</h1>
      </header>
      <RoomSearch todayKey={formatDateKey(new Date())} clubLink={(date) => `/club/reservation?date=${date}`} />
    </div>
  );
};

export default MypageRooms;
