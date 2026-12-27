const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createOnce } = require("./once");

/** 부를 때마다 다음 번호를 만든다 */
function counter() {
  let made = 0;
  return { make: async () => ++made, made: () => made };
}

test("같은 열쇠로 또 부르면 처음 만든 것을 준다. 아직 만드는 중이어도 새로 만들지 않는다", async () => {
  const once = createOnce({ ttlMs: 1000, max: 10 });
  const { make, made } = counter();
  assert.deepEqual(await Promise.all([once("a", make, 0), once("a", make, 0), once("a", make, 999)]), [1, 1, 1]);
  assert.equal(await once("b", make, 0), 2);
  assert.equal(made(), 2);
});

test("시간이 지나면 새로 만든다", async () => {
  const once = createOnce({ ttlMs: 1000, max: 10 });
  const { make } = counter();
  assert.deepEqual([await once("a", make, 0), await once("a", make, 1000), await once("a", make, 1999)], [1, 2, 2]);
});

test("실패도 그대로 준다: 이미 쓴 결과로 또 해 보면 까닭이 다른 말로 바뀐다", async () => {
  const once = createOnce({ ttlMs: 1000, max: 10 });
  await assert.rejects(once("a", async () => { throw new Error("다른 계정과 연동됨"); }, 0), /연동됨/);
  await assert.rejects(once("a", counter().make, 1), /연동됨/);
  assert.equal(await once("a", counter().make, 1000), 1);
});

test("많이 오면 오래된 것부터 잊는다", async () => {
  const once = createOnce({ ttlMs: 1000, max: 2 });
  const { make } = counter();
  for (const key of ["a", "b", "c"]) await once(key, make, 0);
  assert.deepEqual([await once("c", make, 1), await once("b", make, 1), await once("a", make, 1)], [3, 2, 4]);
});
