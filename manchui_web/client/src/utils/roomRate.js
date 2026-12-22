/**
 * 요일 · 시간대 · 인원에 맞는 요금 계산. 서버의 utils/roomRate.js 와 같은 규칙이다.
 * tiers: [{ people(몇 명부터), days, startHour, endHour, hourlyRate }]
 *   days 는 "weekday"(월~금) · "weekend"(토 · 일). 비어 있으면 매일. 공휴일은 따로 보지 않는다.
 *   startHour 가 비어 있으면 모든 시간. endHour 가 startHour 보다 작으면 다음 날까지 (22 → 6).
 * basePeople(기준 인원)을 넘으면 어느 요금이든 1명마다 시간당 extraRate 를 더한다.
 * partnerRate(제휴 가격)가 있으면 나머지는 보지 않고 시간당 그 가격으로만 계산한다.
 */
const isTimed = (tier) => Number.isInteger(tier.startHour) && Number.isInteger(tier.endHour);
const covers = ({ startHour, endHour }, hour) =>
  startHour < endHour ? hour >= startHour && hour < endHour : hour >= startHour || hour < endHour;
/** 인원보다 작거나 같은 줄 중 가장 큰 줄 */
const fitting = (tiers, people) =>
  tiers.filter((tier) => tier.people <= people).reduce((best, tier) => (best && best.people > tier.people ? best : tier), null);

/** 그 요일(0=일)과 시각(0~23시)의 시간당 요금. 더 자세히 적은 줄이 먼저다:
 * 요일+시간대 → 시간대 → 요일 → 매일 모든 시간 → 기본 요금 → 인원이 모자라도 맞는 첫 줄. 모르면 0 */
export function rateAt({ hourlyRate, tiers }, { day, hour }, people) {
  const days = day === 0 || day === 6 ? "weekend" : "weekday";
  const matching = (tiers ?? []).filter((tier) => (!tier.days || tier.days === days) && (!isTimed(tier) || covers(tier, hour)));
  const groups = [[true, true], [false, true], [true, false], [false, false]].map(([byDay, timed]) =>
    matching.filter((tier) => Boolean(tier.days) === byDay && isTimed(tier) === timed),
  );
  const tier = groups.map((group) => fitting(group, people)).find(Boolean);
  return tier?.hourlyRate || hourlyRate || groups.flat()[0]?.hourlyRate || 0;
}

/** 기준 인원을 넘은 사람들의 시간당 추가 요금 */
const extraFor = ({ basePeople, extraRate }, people) =>
  basePeople && extraRate ? Math.max(0, people - basePeople) * extraRate : 0;

/** date("YYYY-MM-DD")의 시작~끝(분) 금액. 자정을 넘긴 시간은 다음 날 요일로 본다.
 * 요금을 모르는 시간이 섞여 있으면 0 (일부만 더한 금액을 보여 주지 않게) */
export function costFor(room, date, startMinute, endMinute, people) {
  const firstDay = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (room.partnerRate) return Math.round((room.partnerRate * (endMinute - startMinute)) / 60);
  const extra = extraFor(room, people);
  let cost = 0;
  let at = startMinute;
  while (at < endMinute) {
    const next = Math.min(endMinute, (Math.floor(at / 60) + 1) * 60);
    const when = { day: (firstDay + Math.floor(at / 1440)) % 7, hour: Math.floor(at / 60) % 24 };
    const rate = rateAt(room, when, people);
    if (!rate) return 0;
    cost += ((rate + extra) * (next - at)) / 60;
    at = next;
  }
  return Math.round(cost);
}

const won = (value) => value.toLocaleString("ko-KR");

/** "시간당 10,000원" · 인원 · 시간대 · 요일마다 다르면 "시간당 12,000~20,000원" · 추가 요금이 있으면 "(4명까지)" · 제휴 가격이 있으면 "제휴 시간당 8,000원" · 모르면 "" */
export function rateLabel({ hourlyRate, tiers, basePeople, extraRate, partnerRate }) {
  if (partnerRate) return `제휴 시간당 ${won(partnerRate)}원`;
  const rates = [hourlyRate, ...(tiers ?? []).map((item) => item.hourlyRate)].filter(Boolean);
  if (rates.length === 0) return "";
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  const upTo = basePeople && extraRate ? ` (${basePeople}명까지)` : "";
  return `시간당 ${low === high ? won(low) : `${won(low)}~${won(high)}`}원${upTo}`;
}

/** 한 사람이 낼 돈 (원 단위 올림). 나눌 수 없으면 null */
export const perPerson = (cost, people) => (cost > 0 && people > 1 ? Math.ceil(cost / people) : null);
