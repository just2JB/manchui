/**
 * 자주 바뀌는 숫자 하나 (재생 위치). 상태(state)로 두면 바뀔 때마다 화면 전체를 다시 그리므로,
 * 필요한 곳만 구독해서 자기 것만 고친다 (playback/useTicker.js).
 *
 * @typedef {{ get: () => number, set: (next: number) => void, subscribe: (fn: () => void) => () => void }} Ticker
 *
 * @param {number} [initial]
 * @returns {Ticker}
 */
export function createTicker(initial = 0) {
  let value = initial;
  /** @type {Set<() => void>} */
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      if (next === value) return;
      value = next;
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

/** max 를 넘지 않게 읽는 시계 (읽기만). 대형을 줄여 끝이 앞당겨지면 그 끝에 멈춰 보인다 */
export function capTicker({ get, subscribe }, max) {
  return { get: () => Math.min(get(), max), subscribe };
}
