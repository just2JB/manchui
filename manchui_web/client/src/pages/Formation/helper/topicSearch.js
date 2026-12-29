/** 물은 말에서 기능을 찾는다. 뜻은 이 브라우저 안에서만 찾는다 (앱 src/model/helperTopics.js 와 같은 방법) */
import { asInitials, initials, jamo } from "./hangul.js";

/** @typedef {import("../../ClubRoom/Team/Formation/model/i18n.js").Words} Words */
/** @typedef {{ name: Words, words: string }} Topic words: 띄어 쓴 비슷한 말들 */

/** 묻는 말에서 뜻이 없는 부분 */
const JUNK =
  /어떻게|어떡해|어디서|어디에|어디|하고싶어요?|고싶어요?|싶어요?|해줘요?|하려면|려면|알려줘|버튼|바꾸기|바꿀래|보기|켜기|쓰기|넣기|넣고|넣어요?|조절|설정|하기|방법|기능|있어요?|나요|좀|하는법|할래|뭐야|에요|예요|\b(?:how|do|does|i|can|to|the|a|an|my|where|is|what|in|of|want|change|add)\b|[?!.,~\s·]/g;
/** 같은 낱말을 칠 때마다 다시 풀지 않는다 @template T @param {(text: string) => T} make @returns {(text: string) => T} */
function remember(make) {
  /** @type {Map<string, T>} */
  const known = new Map();
  return (text) => {
    let made = known.get(text);
    if (made === undefined) known.set(text, (made = make(text)));
    return made;
  };
}
/** @param {string} text */
const strip = (text) => text.toLowerCase().replace(JUNK, "");
/** 띄어쓰기와 부호만 뺀다 @param {string} text */
const squeeze = (text) => text.toLowerCase().replace(/[?!.,~\s·]/g, "");
/** 기능마다의 비슷한 말. 이름은 말마다 다르다 */
const nameOf = remember(strip);
const wordsOf = remember((words) => words.split(" "));
const pairsOf = remember(pairs);
/** 자모 두 개씩 @param {string} text */
function pairs(text) {
  const d = text.normalize("NFD");
  return Array.from({ length: Math.max(0, d.length - 1) }, (_, i) => d.slice(i, i + 2));
}
/** 이보다 많이 겹쳐야 오타로 본다 */
const NEAR = 0.55;
/** 자모가 겹치는 정도 (0~1): 오타를 알아본다 @param {string} a @param {string} b */
function alike(a, b) {
  const one = pairsOf(a);
  const two = pairsOf(b);
  const total = one.length + two.length;
  // 길이가 너무 다르면 다 겹쳐도 닮지 않았다
  if ((2 * Math.min(one.length, two.length)) / total <= NEAR) return 0;
  const rest = two.slice();
  let same = 0;
  for (const pair of one) {
    const i = rest.indexOf(pair);
    if (i < 0) continue;
    same += 1;
    rest.splice(i, 1);
  }
  return (2 * same) / total;
}

const LATIN = /^[a-z0-9]+$/;

/**
 * @param {Topic} topic @param {string} plain 물은 말 그대로 @param {string} all @param {string[]} parts @param {string} name 지금 말의 이름
 * @returns {{ topic: Topic, s: number, part: number }} part: 물은 말에서 알아들은 만큼 (0~1)
 */
function score(topic, plain, all, parts, name) {
  // "3D 설정"과 "3D 보기"처럼 뜻 없는 말을 빼면 같아지는 것은 적은 그대로도 견준다
  const exact = plain === squeeze(name) || plain === squeeze(String(topic.name)) || wordsOf(topic.words).includes(plain);
  const named = exact || all === nameOf(name);
  const words = [...new Set([nameOf(String(topic.name)), nameOf(name), ...wordsOf(topic.words)])].filter(Boolean);
  // 영어는 낱말 단위로 견준다: play 가 player 에 걸리지 않게
  const hits = words.filter((word) => (LATIN.test(word) ? parts.some((part) => part === word || part === `${word}s`) : word.length > 1 && (all.includes(word) || plain.includes(word))));
  // "내보내기"를 알아들었으면 "보내기"는 또 세지 않는다
  const whole = hits.filter((word) => !hits.some((other) => other !== word && other.includes(word)));
  let s = exact ? 5 : named ? 3 : words.includes(all) ? 0.5 : 0;
  for (const word of whole) s += 0.9 + word.length * 0.12;
  for (const word of words) {
    if (word.length === 1 && !LATIN.test(word) && parts.some((part) => part === word || (part.length === 2 && part[0] === word))) s += 0.8;
  }
  let near = 0;
  let known = whole.reduce((sum, word) => sum + word.length, 0) / all.length;
  for (const word of words) {
    if (word.length === 1 || hits.includes(word)) continue;
    for (const part of [...parts, all]) {
      const same = alike(part, word);
      if (same <= NEAR) continue;
      near = Math.max(near, same);
      known = Math.max(known, (same * part.length) / all.length);
    }
  }
  return { topic, s: Math.max(s, near * 0.95), part: named ? 1 : known };
}

/**
 * topics 에서 물은 말에 맞는 기능. sure: 하나로 정해도 되는지 (아니면 "혹시 이거예요?" 라고 묻는다)
 * @param {Topic[]} topics @param {string} question @param {(words: Words) => string} [read] 이름을 지금 말로 @returns {{ sure: boolean, topics: Topic[] }}
 */
export function findIn(topics, question, read = String) {
  const plain = squeeze(question);
  const all = strip(question);
  const parts = question.trim().toLowerCase().replace(/[?!.,~·]/g, " ").split(/\s+/).map(strip).filter(Boolean);
  // "3D로"처럼 토씨가 붙은 영어
  for (const part of [...parts]) for (const latin of part.match(/[a-z0-9]+/g) ?? []) if (latin !== part) parts.push(latin);
  if (!all) return { sure: false, topics: [] };
  const scored = topics.map((topic) => score(topic, plain, all, parts, read(topic.name)))
    .filter(({ s }) => s > 0.5)
    .sort((a, b) => b.s - a.s);
  // 뚜렷이 맞는 것이 있으면 글자만 조금 닮은 것은 뺀다
  const found = scored.filter(({ s }) => s >= scored[0].s * 0.6);
  if (!found.length) return { sure: false, topics: [] };
  // 한 낱말만 알아듣고 나머지를 모르면 되묻는다
  const sure = found[0].s >= 0.8 && found[0].part >= 0.5 && (!found[1] || found[0].s - found[1].s > 0.28);
  return { sure, topics: found.slice(0, sure ? 1 : 3).map(({ topic }) => topic) };
}

/* ───────── 치는 동안의 제안 ───────── */

/** 이만큼은 쳐야 낱말 가운데에서도 찾는다 (푼 낱자) */
const INSIDE = 4;
const jamoOf = remember(jamo);
const initialsOf = remember(initials);
/** 토씨로 볼 수 있는 길이 (푼 낱자) */
const TAIL = 6;

/** 한 낱말이 이 말과 맞는 정도 (0 이면 아니다). 앞에서부터 맞을수록, 남은 글자가 적을수록 크다 @param {string} typed @param {string} word */
function fit(typed, word) {
  if (word === typed) return 5;
  if (word.startsWith(typed)) return 4 + typed.length / word.length;
  // "배속을"처럼 토씨까지 쳤다
  if (word.length >= INSIDE && typed.startsWith(word) && typed.length - word.length <= TAIL) return 3 + word.length / typed.length;
  return typed.length >= INSIDE && word.includes(typed) ? 2 + typed.length / word.length : 0;
}

/** @param {string} text @param {string} name @param {string[]} words */
function closeness(text, name, words) {
  const cho = asInitials(squeeze(text));
  if (cho) {
    const starts = name.split(/[\s·]+/).map(initials);
    if (squeeze(initialsOf(name)).startsWith(cho)) return 5;
    if (starts.some((one) => one.startsWith(cho))) return 4;
    return cho.length > 1 && words.some((word) => initialsOf(word).startsWith(cho)) ? 3 : 0;
  }
  // 보이는 이름과 맞는 것을 앞에
  const shown = [squeeze(name), ...name.toLowerCase().split(/[\s·]+/)].filter(Boolean).map(jamoOf);
  const hidden = words.map(jamoOf);
  /** @param {string} typed */
  const best = (typed) => Math.max(...shown.map((word) => fit(typed, word) && fit(typed, word) + 0.6), ...hidden.map((word) => fit(typed, word)));
  const whole = best(jamo(squeeze(text)));
  if (whole > 0) return whole;
  // 여러 낱말이면 맞는 낱말이 많을수록. 하나만 맞아도 보이되, 통째로 맞는 것(2 이상)보다는 뒤에
  const typed = text.toLowerCase().split(/[?!.,~\s·]+/).filter((one) => strip(one)).map(jamo);
  return typed.length > 1 ? typed.reduce((sum, one) => sum + best(one), 0) / typed.length / 4 : 0;
}

/**
 * topics 에서 치는 동안 보일 기능. 다 치지 않은 글자와 첫소리로도 찾고, 맞는 것이 없으면 뜻이 비슷한 것을 준다
 * @param {Topic[]} topics @param {string} text @param {(words: Words) => string} [read] 이름을 지금 말로 @param {number} [max] @returns {Topic[]}
 */
export function suggestIn(topics, text, read = String, max = 4) {
  if (!squeeze(text)) return [];
  const near = topics.map((topic) => ({ topic, s: closeness(text, read(topic.name), wordsOf(topic.words)) })).filter(({ s }) => s > 0);
  // 같은 정도면 목록에 적은 순서 (sort 는 순서를 지킨다)
  near.sort((a, b) => b.s - a.s);
  const typed = near.filter(({ s }) => s >= 2).map(({ topic }) => topic);
  const { sure, topics: found } = findIn(topics, text, read);
  return [...new Set([...(sure ? found : []), ...typed, ...found, ...near.map(({ topic }) => topic)])].slice(0, max);
}
