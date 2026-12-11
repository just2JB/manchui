import React from "react";
import { IoShareSocialOutline } from "react-icons/io5";
import { useReservationActions } from "./useReservationActions";
import {
  formatReservationDateLabel,
  formatReservationTimeRange,
  reservationDayBadge,
} from "./reservationTimeFormat";
import { getReservationBookerName } from "./reservationLookup";

/**
 * 내 예약 카드 목록: 예약 탭 · 마이페이지가 같이 쓴다.
 * 카드를 누르면 onOpen(reservation), 공유 · 취소는 여기서 처리한다.
 */
const ReservationMyList = ({ reservations, now, onOpen, className = "" }) => {
  const { handleShare, handleCancel } = useReservationActions();

  return (
    <ul className={`reservation__myList ${className}`.trim()}>
      {reservations.map((r) => {
        const badge = reservationDayBadge(r.date, now);
        return (
          <li key={r._id} className="reservation__myCard">
            <button
              type="button"
              className="reservation__myMain"
              onClick={() => onOpen?.(r)}
              aria-label={`${formatReservationDateLabel(r.date)} 예약 현황 보기`}
            >
              <span className="reservation__myDate">
                {formatReservationDateLabel(r.date)}
                {badge ? (
                  <span
                    className={`reservation__myBadge${badge.soon ? " reservation__myBadge--soon" : ""}`}
                  >
                    {badge.text}
                  </span>
                ) : null}
              </span>
              <span className="reservation__myTime">
                {formatReservationTimeRange(r.time)}
              </span>
              <span className="reservation__myMeta">
                {getReservationBookerName(r)}
                {r.headcount != null ? ` · ${r.headcount}명` : ""}
              </span>
            </button>
            <div className="reservation__myActions">
              <button
                type="button"
                className="reservation__shareBtn"
                onClick={() => void handleShare(r._id)}
                aria-label="예약 공유"
                title="공유"
              >
                <IoShareSocialOutline
                  className="reservation__shareBtnIcon"
                  aria-hidden
                />
              </button>
              <button
                type="button"
                className="reservation__cancelBtn"
                onClick={() => void handleCancel(r._id)}
              >
                취소
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export default ReservationMyList;
