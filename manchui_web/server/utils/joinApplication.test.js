const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readApplication } = require("./joinApplication");

const FORM = {
  name: "김만취",
  studentId: "2024123456",
  academicState: "재학",
  grade: 2,
  college: "소프트웨어융합대학",
  major: "컴퓨터학부",
  contact: "010-1234-5678",
  wish: "",
};

test("가입 화면이 보내는 그대로 받는다", () => {
  const { application, message } = readApplication(FORM);
  assert.equal(message, undefined);
  assert.deepEqual(application, { ...FORM, studentId: 2024123456 });
});

test("학번에 띄어쓰기 · 하이픈이 섞여도 숫자로 저장한다", () => {
  for (const studentId of ["2024 123456", "2024-123456", " 2024123456 ", 2024123456]) {
    assert.equal(readApplication({ ...FORM, studentId }).application.studentId, 2024123456);
  }
});

test("전공 직접 입력 · 카카오ID · 5학년도 받는다", () => {
  const custom = { ...FORM, college: "직접입력", major: "없는학과", contact: "manchui_id", grade: 5 };
  assert.equal(readApplication(custom).application.major, "없는학과");
});

test("틀린 칸을 알려 준다", () => {
  const cases = [
    [{ name: "  " }, /이름/],
    [{ studentId: "202412345" }, /학번/],
    [{ studentId: "20241234567" }, /학번/],
    [{ studentId: undefined }, /학번/],
    [{ academicState: "" }, /학적/],
    [{ grade: 0 }, /학년/],
    [{ grade: 6 }, /학년/],
    [{ grade: null }, /학년/],
    [{ grade: "abc" }, /학년/],
    [{ college: undefined }, /단과대학/],
    [{ major: "" }, /전공/],
    [{ contact: " " }, /연락처/],
  ];
  for (const [change, message] of cases) {
    const result = readApplication({ ...FORM, ...change });
    assert.equal(result.application, undefined);
    assert.match(result.message, message);
  }
  assert.match(readApplication(undefined).message, /이름/);
});
