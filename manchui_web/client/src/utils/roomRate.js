/**
 * 시간대와 인원에 맞는 요금 계산. 서버의 utils/roomRate.js 와 같은 규칙이다.
 * tiers: [{ people(몇 명부터), startHour, endHour, hourlyRate }]
 *   startHour 가 비어 있으면 모든 시간. endHour 가 startHour 보다 작으면 다음 날까지 (22 → 6).
 */
const isTimed = (tier) => Number.isInteger(tier.startHour) && Number.isInteger(tier.endHour);
const covers = ({ startHour, endHour }, hour) =>
  startHour < endHour ? hour >= startHour && hour < endHour : hour >= startHour || hour < endHour;
/** 인원보다 작거나 같은 줄 중 가장 큰 줄 */
const fitting = (tiers, people) =>
  tiers.filter((tier) => tier.people <= people).reduce((best, tier) => (best && best.people > tier.people ? best : tier), null);

/** 그 시각(0~23시)의 시간당 요금: 시간대가 맞는 줄 → 모든 시간 줄 → 기본 요금 → 인원이 모자라도 첫 줄. 모르면 0 */
export function rateAt({ hourlyRate, tiers }, hour, people) {
  const timed = (tiers ?? []).filter((tier) => isTimed(tier) && covers(tier, hour));
  const always = (tiers ?? []).filter((tier) => !isTimed(tier));
  const tier = fitting(timed, people) ?? fitting(always, people);
  return tier?.hourlyRate || hourlyRate || timed[0]?.hourlyRate || always[0]?.hourlyRate || 0;
}

/** 시작~끝(분)의 금액. 요금을 모르는 시간이 섞여 있으면 0 (일부만 더한 금액을 보여 주지 않게) */
export function costFor(room, startMinute, endMinute, people) {
  let cost = 0;
  let at = startMinute;
  while (at < endMinute) {
    const next = Math.min(endMinute, (Math.floor(at / 60) + 1) * 60);
    const rate = rateAt(room, Math.floor(at / 60) % 24, people);
    if (!rate) return 0;
    cost += (rate * (next - at)) / 60;
    at = next;
  }
  return Math.round(cost);
}

const won = (value) => value.toLocaleString("ko-KR");

/** "시간당 10,000원" · 인원이나 시간대마다 다르면 "시간당 12,000~20,000원" · 모르면 "" */
export function rateLabel({ hourlyRate, tiers }) {
  const rates = [hourlyRate, ...(tiers ?? []).map((item) => item.hourlyRate)].filter(Boolean);
  if (rates.length === 0) return "";
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  return `시간당 ${low === high ? won(low) : `${won(low)}~${won(high)}`}원`;
}

/** 한 사람이 낼 돈 (원 단위 올림). 나눌 수 없으면 null */
export const perPerson = (cost, people) => (cost > 0 && people > 1 ? Math.ceil(cost / people) : null);
