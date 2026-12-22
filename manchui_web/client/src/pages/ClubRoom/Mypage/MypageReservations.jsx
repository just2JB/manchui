import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus";
import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IoAdd, IoCalendarClearOutline, IoChevronBack } from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import { sortReservationsByDate } from "../Reservation/reservationTimeFormat";
import MyReservationCards from "../Reservation/MyReservationCards";
import {
  countActiveReservations,
  filterVisibleReservations,
} from "../Reservation/reservationRetention";
import { useReservationNow } from "../Reservation/useReservationLiveSync";
import ClubRoomRulesBar from "../Reservation/ClubRoomRulesBar";
import {
  emptyReservationsMine,
  isClubInitialLoading,
  isClubLoadFailed,
  useInvalidateClubReservations,
  useMyReservationsQuery,
} from "../../../queries/useClubQueries";
import "../Reservation/Reservation.css";
import "./Mypage.css";


/** 마이페이지 · 내 예약: 다음 예약을 크게, 나머지는 날짜 칸 목록으로 */
const MypageReservations = () => {
  const nav = useNavigate();
  const { user } = useAuth();
  const userId = user?._id;

  const mineQuery = useMyReservationsQuery(userId);
  const invalidateReservations = useInvalidateClubReservations(userId);
  useRefreshOnFocus(invalidateReservations);

  const mineData = mineQuery.data ?? emptyReservationsMine();
  const myReservations = mineData.reservations;
  const limit = mineData.quota.limit;
  const loading = isClubInitialLoading(mineQuery);
  const failed = isClubLoadFailed(mineQuery);
  const now = useReservationNow();

  const upcoming = useMemo(
    () => sortReservationsByDate(filterVisibleReservations(myReservations, now)),
    [myReservations, now],
  );
  const activeCount = useMemo(
    () => countActiveReservations(myReservations, now),
    [myReservations, now],
  );
  const left = Math.max(0, limit - activeCount);

  const openDay = (r) => nav(`/club/reservation?date=${r.date}`);
  const first = upcoming[0];

  return (
    <div className="mypageHub myRes">
      <header className="myRes__top">
        <button
          type="button"
          className="myRes__back"
          onClick={() => nav("/club/mypage")}
          aria-label="마이페이지로"
        >
          <IoChevronBack aria-hidden />
        </button>
        <h1 className="myRes__title">내 예약</h1>
        <ClubRoomRulesBar inline />
      </header>

      {/* 예약 가능 건수: 한 줄 + 얇은 막대 */}
      {!failed ? (
        <section className="myRes__quota" aria-label="예약 가능 건수" aria-busy={loading}>
          <span className="myRes__quotaText">
            예약 <strong>{loading ? "–" : activeCount}/{limit}</strong>
            {!loading ? <span> · {left > 0 ? `${left}건 남음` : "모두 사용"}</span> : null}
          </span>
          <span className="myRes__quotaBar" aria-hidden>
            <span style={{ width: `${loading || !limit ? 0 : Math.min(100, (activeCount / limit) * 100)}%` }} />
          </span>
        </section>
      ) : null}

      {failed ? (
        <section className="myRes__empty" role="alert">
          <p className="myRes__emptyTitle">내 예약을 불러오지 못했어요</p>
          <p className="myRes__emptyText">인터넷 연결을 확인하고 다시 시도해 주세요.</p>
          <button
            type="button"
            className="myRes__primary"
            onClick={() => void mineQuery.refetch()}
            disabled={mineQuery.isFetching}
          >
            {mineQuery.isFetching ? "불러오는 중…" : "다시 시도"}
          </button>
        </section>
      ) : loading ? (
        <div className="myRes__skeleton" aria-hidden>
          <div className="myRes__skelHero" />
          <div className="myRes__skelRow" />
        </div>
      ) : !first ? (
        <section className="myRes__empty">
          <IoCalendarClearOutline className="myRes__emptyIcon" aria-hidden />
          <p className="myRes__emptyTitle">예정된 예약이 없어요</p>
          <p className="myRes__emptyText">날짜와 시간만 고르면 바로 예약돼요.</p>
          <Link className="myRes__primary" to="/club/reservation">
            동아리방 예약하기
          </Link>
        </section>
      ) : (
        <>
          <MyReservationCards reservations={upcoming} now={now} onOpen={openDay} />

          {left > 0 ? (
            <Link className="myRes__newBtn" to="/club/reservation">
              <IoAdd aria-hidden /> 새 예약하기
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
};

export default MypageReservations;
