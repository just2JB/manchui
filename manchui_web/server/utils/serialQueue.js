/**
 * 맡긴 일을 받은 순서대로 한 번에 하나씩 실행한다. 앞의 일이 실패해도 다음 일은 그대로 한다.
 * @returns {<T>(task: () => Promise<T>) => Promise<T>}
 */
function createSerialQueue() {
  let tail = Promise.resolve();
  return (task) => {
    const run = tail.then(task);
    tail = run.catch(() => {});
    return run;
  };
}

/**
 * 같은 열쇠(key)끼리만 한 번에 하나씩 실행한다. 다른 열쇠는 서로 기다리지 않는다.
 * 끝난 열쇠는 지워서 쌓이지 않게 한다.
 * @returns {<T>(key: string, task: () => Promise<T>) => Promise<T>}
 */
function createKeyedQueue() {
  const tails = new Map();
  return (key, task) => {
    const run = (tails.get(key) ?? Promise.resolve()).then(task);
    const tail = run.catch(() => {});
    tails.set(key, tail);
    tail.then(() => {
      if (tails.get(key) === tail) tails.delete(key);
    });
    return run;
  };
}

module.exports = { createSerialQueue, createKeyedQueue };
