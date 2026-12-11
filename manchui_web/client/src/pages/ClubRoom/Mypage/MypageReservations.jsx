import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus";
import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  IoAdd,
  IoCalendarClearOutline,
  IoChevronBack,
  IoChevronForward,
  IoPeopleOutline,
  IoShareSocialOutline,
  IoTimeOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import {
  formatReservationTimeRange,
  reservationDayBadge,
  sortReservationsByDate,
} from "../Reservation/reservationTimeFormat";
import { getReservationBookerName } from "../Reservation/reservationLookup";
import {
  countActiveReservations,
  filterVisibleReservations,
} from "../Reservation/reservationRetention";
import { useReservationNow } from "../Reservation/useReservationLiveSync";
import { useReservationActions } from "../Reservation/useReservationActions";
import ClubRoomRulesBar from "../Reservation/ClubRoomRulesBar";
import {
  emptyReservationsMine,
  isClubInitialLoading,
  useInvalidateClubReservations,
  useMyReservationsQuery,
} from "../../../queries/useClubQueries";
import "../Reservation/Reservation.css";
import "./Mypage.css";
import "./MypageReservations.css";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** 카드에 쓸 값들: 날짜 칸 · 시간 · 상태 */
function describe(r, now) {
  const [y, m, d] = String(r.date).split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const hours = (r.time ?? []).map(Number).filter((n) => !Number.isNaN(n));
  const start = hours.length ? Math.min(...hours) : 0;
  const end = hours.length ? Math.max(...hours) + 1 : 0;
  const isToday =
    now.getFullYear() === y && now.getMonth() + 1 === m && now.getDate() === d;
  const nowH = now.getHours() + now.getMinutes() / 60;
  const inUse = isToday && nowH >= start && nowH < end;
  const badge = inUse ? { text: "사용 중", tone: "live" } : reservationDayBadge(r.date, now);
  return {
    month: m,
    day: d,
    weekday: WEEK[date.getDay()],
    weekend: date.getDay() === 0 || date.getDay() === 6,
    timeRange: formatReservationTimeRange(r.time),
    duration: hours.length,
    team: getReservationBookerName(r),
    headcount: r.headcount,
    badge,
  };
}

function Badge({ badge }) {
  if (!badge) return null;
  const tone = badge.tone ?? (badge.soon ? "soon" : "later");
  return <span className={`myRes__badge myRes__badge--${tone}`}>{badge.text}</span>;
}

function DateTile({ info, size = "md" }) {
  return (
    <span className={`myRes__dateTile myRes__dateTile--${size}`} aria-hidden>
      <span className="myRes__dateMonth">{info.month}월</span>
      <span className="myRes__dateDay">{info.day}</span>
      <span className={`myRes__dateWeek${info.weekend ? " myRes__dateWeek--weekend" : ""}`}>
        {info.weekday}
      </span>
    </span>
  );
}

function RowActions({ id, onShare, onCancel }) {
  return (
    <span className="myRes__iconGroup">
      <button
        type="button"
        className="myRes__iconBtn"
        onClick={() => void onShare(id)}
        aria-label="예약 공유"
        title="공유"
      >
        <IoShareSocialOutline aria-hidden />
      </button>
      <button
        type="button"
        className="myRes__iconBtn myRes__iconBtn--danger"
        onClick={() => void onCancel(id)}
        aria-label="예약 취소"
        title="취소"
      >
        <IoTrashOutline aria-hidden />
      </button>
    </span>
  );
}

/** 마이페이지 · 내 예약: 다음 예약을 크게, 나머지는 날짜 칸 목록으로 */
const MypageReservations = () => {
  const nav = useNavigate();
  const { user } = useAuth();
  const userId = user?._id;

  const mineQuery = useMyReservationsQuery(userId);
  const invalidateReservations = useInvalidateClubReservations(userId);
  useRefreshOnFocus(invalidateReservations);
  const { handleShare, handleCancel } = useReservationActions();

  const mineData = mineQuery.data ?? emptyReservationsMine();
  const myReservations = mineData.reservations;
  const limit = mineData.quota.limit;
  const loading = isClubInitialLoading(mineQuery);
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
  const [first, ...rest] = upcoming;
  const firstInfo = first ? describe(first, now) : null;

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
      <section className="myRes__quota" aria-label="예약 가능 건수" aria-busy={loading}>
        <span className="myRes__quotaText">
          예약 <strong>{loading ? "–" : activeCount}/{limit}</strong>
          {!loading ? <span> · {left > 0 ? `${left}건 남음` : "모두 사용"}</span> : null}
        </span>
        <span className="myRes__quotaBar" aria-hidden>
          <span style={{ width: `${loading || !limit ? 0 : Math.min(100, (activeCount / limit) * 100)}%` }} />
        </span>
      </section>

      {loading ? (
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
          {/* 가장 가까운 예약: 크게 */}
          <section className="myRes__section" aria-labelledby="myres-next">
            <h2 id="myres-next" className="myRes__label">다음 예약</h2>
            <article className="myRes__hero">
              <button type="button" className="myRes__heroMain" onClick={() => openDay(first)}>
                <DateTile info={firstInfo} size="lg" />
                <span className="myRes__heroBody">
                  <Badge badge={firstInfo.badge} />
                  <span className="myRes__heroTime">{firstInfo.timeRange}</span>
                  <span className="myRes__meta">
                    <span>
                      <IoTimeOutline aria-hidden /> {firstInfo.duration}시간
                    </span>
                    <span>
                      <IoPeopleOutline aria-hidden /> {firstInfo.team}
                      {firstInfo.headcount != null ? ` · ${firstInfo.headcount}명` : ""}
                    </span>
                  </span>
                </span>
              </button>
              <div className="myRes__heroActions">
                <button type="button" className="myRes__ghost" onClick={() => openDay(first)}>
                  그날 예약 현황 <IoChevronForward aria-hidden />
                </button>
                <RowActions id={first._id} onShare={handleShare} onCancel={handleCancel} />
              </div>
            </article>
          </section>

          {rest.length > 0 ? (
            <section className="myRes__section" aria-labelledby="myres-rest">
              <h2 id="myres-rest" className="myRes__label">
                이후 예약 <span className="myRes__count">{rest.length}</span>
              </h2>
              <ul className="myRes__list">
                {rest.map((r, i) => {
                  const info = describe(r, now);
                  return (
                    <li key={r._id} className="myRes__row" style={{ "--row-i": i }}>
                      <button type="button" className="myRes__rowMain" onClick={() => openDay(r)}>
                        <DateTile info={info} />
                        <span className="myRes__rowBody">
                          <span className="myRes__rowTime">{info.timeRange}</span>
                          <span className="myRes__rowSub">
                            {info.team}
                            {info.headcount != null ? ` · ${info.headcount}명` : ""}
                          </span>
                        </span>
                        <Badge badge={info.badge} />
                      </button>
                      <RowActions id={r._id} onShare={handleShare} onCancel={handleCancel} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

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
