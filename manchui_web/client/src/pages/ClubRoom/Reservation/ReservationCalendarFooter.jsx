import React from "react";

export default function ReservationCalendarFooter({
  loading,
  hint,
  onToday,
  isViewingTodayMonth = false,
}) {
  return (
    <div className="reservation__calendarFooter">
      {/* 불러오는 중 문구는 띄우지 않는다: 떴다 사라지며 아래가 들썩였다 */}
      {!loading && hint ? (
        <p className="reservation__hint">{hint}</p>
      ) : (
        <span />
      )}
      {!isViewingTodayMonth ? (
        <button
          type="button"
          className="reservation__todayBtn"
          onClick={onToday}
          disabled={loading}
          aria-label="오늘 날짜가 있는 달로 이동"
        >
          오늘로
        </button>
      ) : null}
    </div>
  );
}
