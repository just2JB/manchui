const { test } = require("node:test");
const assert = require("node:assert/strict");
const { normalizeEmail, isValidEmail } = require("./emailAddress");

test("이메일 형식을 확인한다", () => {
  for (const email of ["a@b.co", "first.last+tag@mail.example.com"]) assert.equal(isValidEmail(email), true, email);
  for (const email of ["", "a", "a@b", "a@b.", "a b@c.com", "a@@b.com", "@b.com"]) {
    assert.equal(isValidEmail(email), false, email);
  }
  assert.equal(normalizeEmail("  Name@Example.COM "), "name@example.com");
});

test("254자까지 받고, 아주 긴 값도 바로 끝난다", () => {
  const domain = "@example.com";
  assert.equal(isValidEmail("a".repeat(254 - domain.length) + domain), true);
  assert.equal(isValidEmail("a".repeat(255 - domain.length) + domain), false);
  const started = performance.now();
  assert.equal(isValidEmail(`a@${".".repeat(100_000)}@`), false);
  assert.ok(performance.now() - started < 50);
});
