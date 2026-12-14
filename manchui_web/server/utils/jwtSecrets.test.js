const test = require("node:test");
const assert = require("node:assert/strict");
const { getJwtSecretWarnings } = require("./jwtSecrets");

test("둘 다 따로 있으면 경고 없음", () => {
  assert.deepEqual(getJwtSecretWarnings({ JWT_ACCESS_SECRET: "a", JWT_REFRESH_SECRET: "b" }), []);
});

test("JWT_SECRET 하나로 대체되면 경고", () => {
  const warnings = getJwtSecretWarnings({ JWT_SECRET: "s" });
  assert.equal(warnings.length, 3);
  assert.ok(warnings.some((w) => w.includes("같은 비밀키")));
});

test("한쪽만 대체돼도 같은 키면 경고", () => {
  const warnings = getJwtSecretWarnings({ JWT_ACCESS_SECRET: "s", JWT_SECRET: "s" });
  assert.ok(warnings.some((w) => w.includes("JWT_REFRESH_SECRET")));
  assert.ok(warnings.some((w) => w.includes("같은 비밀키")));
});

test("아무것도 없으면 만들 수 없다고 경고", () => {
  const warnings = getJwtSecretWarnings({});
  assert.equal(warnings.length, 2);
  assert.ok(warnings.every((w) => w.includes("없습니다")));
});

test("경고에 비밀키 값이 들어가지 않음", () => {
  const warnings = getJwtSecretWarnings({ JWT_SECRET: "super-secret-value" });
  assert.ok(warnings.every((w) => !w.includes("super-secret-value")));
});
