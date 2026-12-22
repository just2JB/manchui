/**
 * 인원에 맞는 시간당 요금. 서버의 utils/roomRate.js 와 같은 규칙이다.
 * tiers: [{ people(몇 명부터), hourlyRate }] 인원 오름차순. 요금을 모르면 0
 */
export function rateFor({ hourlyRate, tiers }, people) {
  const list = tiers ?? [];
  const tier = list.filter((item) => item.people <= people).at(-1);
  return tier?.hourlyRate || hourlyRate || list[0]?.hourlyRate || 0;
}

const won = (value) => value.toLocaleString("ko-KR");

/** "시간당 10,000원" · 인원마다 다르면 "시간당 12,000~20,000원" · 모르면 "" */
export function rateLabel({ hourlyRate, tiers }) {
  const rates = [hourlyRate, ...(tiers ?? []).map((item) => item.hourlyRate)].filter(Boolean);
  if (rates.length === 0) return "";
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  return `시간당 ${low === high ? won(low) : `${won(low)}~${won(high)}`}원`;
}

/** 한 사람이 낼 돈 (원 단위 올림). 나눌 수 없으면 null */
export const perPerson = (cost, people) => (cost > 0 && people > 1 ? Math.ceil(cost / people) : null);
