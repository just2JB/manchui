/**
 * 인원에 맞는 시간당 요금. 화면의 client/src/utils/roomRate.js 와 같은 규칙이다.
 * tiers: [{ people(몇 명부터), hourlyRate }] 인원 오름차순. 인원보다 작거나 같은 것 중 가장 큰 칸 → 기본 요금 → 첫 칸.
 * 요금을 모르면 0
 */
function rateFor({ hourlyRate, tiers }, people) {
  const list = tiers ?? [];
  const tier = list.filter((item) => item.people <= people).at(-1);
  return tier?.hourlyRate || hourlyRate || list[0]?.hourlyRate || 0;
}

module.exports = { rateFor };
