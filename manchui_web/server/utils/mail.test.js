const { test } = require("node:test");
const assert = require("node:assert/strict");
const { sendSignupVerificationEmail } = require("./mail");

test("메일 회사가 알려 준 오류 내용은 화면에 보일 말에 넣지 않는다", async (t) => {
  t.mock.method(console, "error", () => {});
  process.env.RESEND_API_KEY = "test-key";
  t.after(() => delete process.env.RESEND_API_KEY);

  for (const detail of ["The example.com domain is not verified", "API key re_123 is invalid"]) {
    t.mock.method(globalThis, "fetch", async () => Response.json({ message: detail }, { status: 403 }));
    await assert.rejects(sendSignupVerificationEmail("a@example.com", "123456"), (error) => {
      assert.equal(error.code, "MAIL_DELIVERY_FAILED");
      assert.equal(error.message, "인증번호 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      assert.equal(error.cause.message, detail);
      return true;
    });
  }
});
