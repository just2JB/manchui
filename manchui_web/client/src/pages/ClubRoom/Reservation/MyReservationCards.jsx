import React from "react";
import {
  IoChevronForward,
  IoPeopleOutline,
  IoShareSocialOutline,
  IoTimeOutline,
  IoTrashOutline,
} from "react-icons/io5";
import {
  formatReservationTimeRange,
  reservationDayBadge,
} from "./reservationTimeFormat";
import { getReservationBookerName } from "./reservationLookup";
import { useReservationActions } from "./useReservationActions";
import "./MyReservationCards.css";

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

/**
 * 내 예약 카드: 가장 가까운 예약은 크게, 나머지는 날짜 칸 목록.
 * 예약 탭 · 마이페이지가 같이 쓴다. 카드를 누르면 onOpen(reservation).
 * reservations 는 날짜순으로 정렬해서 넘긴다.
 */
export default function MyReservationCards({
  reservations,
  now,
  onOpen,
  compact = false,
  showLabels = true,
}) {
  const { handleShare, handleCancel } = useReservationActions();
  const openDay = (r) => onOpen?.(r);
  const [first, ...rest] = reservations;
  if (!first) return null;
  const firstInfo = describe(first, now);
  return (
    <div className={`myResCards${compact ? " myResCards--compact" : ""}`}>
      {/* 가장 가까운 예약: 크게 */}
      <section className="myRes__section" aria-label="다음 예약">
        {showLabels ? <h3 className="myRes__label">다음 예약</h3> : null}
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
        <section className="myRes__section" aria-label="이후 예약">
          {showLabels ? (
            <h3 className="myRes__label">
              이후 예약 <span className="myRes__count">{rest.length}</span>
            </h3>
          ) : null}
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
    </div>
  );
}
