import { IoAdd, IoTrashOutline } from "react-icons/io5";

const MAX_TIERS = 24;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const EMPTY = { people: null, days: null, startHour: null, endHour: null, hourlyRate: null };

/** 요일 · 시간대 · 인원마다 요금이 다른 방의 요금표. 저장할 때 요금이 없는 줄은 버려지고 요일 · 시간 · 인원 순으로 정리된다 */
export default function RoomTierRows({ tiers, onChange }) {
  const patch = (index, value) => onChange(tiers.map((tier, i) => (i === index ? { ...tier, ...value } : tier)));
  const count = (value) => Math.max(0, Number(value)) || null;

  const setStart = (index, value) => {
    if (value === "") return patch(index, { startHour: null, endHour: null });
    const startHour = Number(value);
    const { endHour } = tiers[index];
    return patch(index, { startHour, endHour: endHour == null || endHour === startHour ? 24 : endHour });
  };

  const add = () => {
    // 인원만 바꿔 잇달아 넣기 쉽게 바로 윗줄의 요일과 시간대를 이어받는다
    const { days = null, startHour = null, endHour = null } = tiers.at(-1) ?? {};
    onChange([...tiers, { ...EMPTY, days, startHour, endHour }]);
  };

  return (
    <div className="studioCard__field studioCard__url" role="group" aria-label="요일 · 시간대 · 인원별 요금">
      요일 · 시간대 · 인원별 시간당 요금 (다를 때만)
      {tiers.map((tier, index) => (
        <div key={index} className="studioTier">
          <span className="studioTier__time">
            <select
              value={tier.days ?? ""}
              onChange={(e) => patch(index, { days: e.target.value || null })}
              aria-label={`${index + 1}번째 줄 요일`}
            >
              <option value="">매일</option>
              <option value="weekday">평일</option>
              <option value="weekend">주말</option>
            </select>
            <select
              value={tier.startHour ?? ""}
              onChange={(e) => setStart(index, e.target.value)}
              aria-label={`${index + 1}번째 줄 시작 시간`}
            >
              <option value="">모든 시간</option>
              {HOURS.map((hour) => (
                <option key={hour} value={hour}>
                  {hour}시부터
                </option>
              ))}
            </select>
            {tier.startHour != null ? (
              <select
                value={tier.endHour ?? 24}
                onChange={(e) => patch(index, { endHour: Number(e.target.value) })}
                aria-label={`${index + 1}번째 줄 끝 시간`}
              >
                {HOURS.map((hour) => hour + 1)
                  .filter((hour) => hour !== tier.startHour)
                  .map((hour) => (
                    <option key={hour} value={hour}>
                      {hour < tier.startHour ? "다음 날 " : ""}
                      {hour}시까지
                    </option>
                  ))}
              </select>
            ) : null}
          </span>
          <span className="studioTier__rate">
            <input
              className="studioTier__people"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder={tier.days || tier.startHour != null ? "1" : ""}
              value={tier.people ?? ""}
              onChange={(e) => patch(index, { people: count(e.target.value) })}
              aria-label={`${index + 1}번째 줄 시작 인원`}
            />
            <span>명부터</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              value={tier.hourlyRate ?? ""}
              onChange={(e) => patch(index, { hourlyRate: count(e.target.value) })}
              aria-label={`${index + 1}번째 줄 시간당 요금`}
            />
            <span>원</span>
            <button
              type="button"
              className="studioCard__icon"
              onClick={() => onChange(tiers.filter((_, i) => i !== index))}
              aria-label={`${index + 1}번째 줄 지우기`}
            >
              <IoTrashOutline aria-hidden />
            </button>
          </span>
        </div>
      ))}
      {tiers.length < MAX_TIERS ? (
        <button type="button" className="aPlace__copy studioTier__add" onClick={add}>
          <IoAdd aria-hidden /> 요금 추가
        </button>
      ) : null}
    </div>
  );
}
