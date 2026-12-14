/**
 * 상품 추첨 화면 계산 (순수 함수).
 * 참여자 붙여넣기: 줄 · 쉼표 · 탭으로 나누고, "이름 3" · "이름 x3" · "이름 3회" · "이름, 3" 은 횟수, 같은 이름은 합친다.
 */
const COUNT_AFTER = /^(.*?\S)\s*(?:\s|[x×*]\s*)(\d{1,3})\s*(?:회|번)?$/;
const ONLY_NUMBER = /^(\d{1,3})\s*(?:회|번)?$/;

export const parseParticipantText = (text) => {
  const merged = new Map();
  const order = [];
  const add = (name, entries) => {
    if (!merged.has(name)) order.push(name);
    merged.set(name, (merged.get(name) ?? 0) + entries);
  };
  for (const line of String(text ?? "").split(/\r?\n/)) {
    let last = null;
    for (const raw of line.split(/[,\t]/)) {
      const part = raw.trim().replace(/\s+/g, " ");
      if (!part) continue;
      const only = part.match(ONLY_NUMBER);
      if (only && last) {
        // "이름, 3": 바로 앞 이름의 1회를 3회로
        merged.set(last, merged.get(last) - 1 + Number(only[1]));
        last = null;
        continue;
      }
      if (only) continue;
      const counted = part.match(COUNT_AFTER);
      const name = (counted ? counted[1] : part).slice(0, 40);
      add(name, counted ? Math.max(1, Number(counted[2])) : 1);
      last = counted ? null : name;
    }
  }
  return order.map((name) => ({ name, entries: merged.get(name) }));
};

/** 지금 목록에 더하기: 같은 이름은 횟수를 더한다 */
export const mergeParticipants = (list, added) => {
  const next = list.map((p) => ({ ...p }));
  for (const person of added) {
    const same = next.find((p) => p.name === person.name);
    if (same) same.entries += person.entries;
    else next.push({ ...person });
  }
  return next;
};

export const weightOf = (entries, maxEntries) => Math.min(Math.max(1, Number(entries) || 1), Math.max(1, Number(maxEntries) || 1));

export const winnerTotal = (prizes) => prizes.reduce((sum, p) => sum + Math.max(0, Math.floor(Number(p.winnerCount) || 0)), 0);

/** 추첨 버튼을 막는 이유 (서버와 같은 규칙), 되면 "" */
export const drawProblem = (prizes, participants) => {
  const total = winnerTotal(prizes.filter((p) => p.label.trim()));
  const people = participants.filter((p) => p.name.trim()).length;
  if (total <= 0) return "당첨 인원이 있는 상품을 넣어 주세요";
  if (!people) return "참여자를 넣어 주세요";
  if (people < total) return `참여자 ${people}명이 당첨 인원 ${total}명보다 적어요`;
  return "";
};

/** 결과를 상품 순서대로 묶기 (이름 가나다순) */
export const resultsByPrize = (results, prizes) => {
  const order = [...new Set([...prizes.map((p) => p.label), ...results.map((r) => r.prize)])];
  return order
    .map((prize) => ({
      prize,
      winners: results.filter((r) => r.prize === prize).sort((a, b) => a.name.localeCompare(b.name, "ko")),
    }))
    .filter((group) => group.winners.length);
};

/** 단톡방에 붙여 넣을 결과 글 */
export const resultsText = (title, groups) =>
  [`[${title}] 추첨 결과`, ...groups.map((g) => `${g.prize}: ${g.winners.map((w) => w.name).join(", ")}`)].join("\n");
