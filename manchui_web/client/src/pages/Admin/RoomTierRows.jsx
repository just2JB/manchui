import { IoAdd, IoTrashOutline } from "react-icons/io5";

const MAX_TIERS = 8;

/** 인원마다 요금이 다른 방의 요금표. 저장할 때 빈 줄은 버려지고 인원 순으로 정리된다 */
export default function RoomTierRows({ tiers, onChange }) {
  const patch = (index, field, value) =>
    onChange(tiers.map((tier, i) => (i === index ? { ...tier, [field]: Math.max(0, Number(value)) || null } : tier)));
  return (
    <div className="studioCard__field studioCard__url" role="group" aria-label="인원별 요금">
      인원별 요금 (인원마다 다를 때만)
      {tiers.map((tier, index) => (
        <div key={index} className="studioTier">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={tier.people ?? ""}
            onChange={(e) => patch(index, "people", e.target.value)}
            aria-label={`${index + 1}번째 줄 시작 인원`}
          />
          <span>명부터</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            value={tier.hourlyRate ?? ""}
            onChange={(e) => patch(index, "hourlyRate", e.target.value)}
            aria-label={`${index + 1}번째 줄 시간당 요금`}
          />
          <span>원 / 시간</span>
          <button
            type="button"
            className="studioCard__icon"
            onClick={() => onChange(tiers.filter((_, i) => i !== index))}
            aria-label={`${index + 1}번째 줄 지우기`}
          >
            <IoTrashOutline aria-hidden />
          </button>
        </div>
      ))}
      {tiers.length < MAX_TIERS ? (
        <button
          type="button"
          className="aPlace__copy studioTier__add"
          onClick={() => onChange([...tiers, { people: null, hourlyRate: null }])}
        >
          <IoAdd aria-hidden /> 인원 추가
        </button>
      ) : null}
    </div>
  );
}
