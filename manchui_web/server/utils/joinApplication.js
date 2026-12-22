const text = (value, max) => String(value ?? "").trim().slice(0, max);

/**
 * 가입 신청 내용을 저장할 모양으로 정리한다 → { application } 또는 { message: 어느 칸이 틀렸는지 }.
 * 규칙은 가입 화면(JoinForm.jsx)과 같거나 더 느슨하게 둔다: 화면을 통과한 신청이 여기서 막히지 않게.
 */
function readApplication(body) {
  const { name, academicState, college, major, grade, studentId, contact, wish } = body ?? {};
  // 띄어쓰기 · 하이픈을 섞어 적은 학번도 받는다
  const studentDigits = String(studentId ?? "").replace(/\D/g, "");
  const application = {
    name: text(name, 50),
    major: text(major, 100),
    academicState: text(academicState, 50),
    college: text(college, 100),
    grade: Number(grade),
    studentId: Number(studentDigits),
    contact: text(contact, 50),
    wish: text(wish, 2000),
  };
  const fail = (message) => ({ message });
  if (!application.name) return fail("이름을 입력해 주세요.");
  if (studentDigits.length !== 10) return fail("학번을 10자리 숫자로 입력해 주세요.");
  if (!application.academicState) return fail("학적상태를 선택해 주세요.");
  if (![1, 2, 3, 4, 5].includes(application.grade)) return fail("학년을 선택해 주세요.");
  if (!application.college) return fail("단과대학을 선택해 주세요.");
  if (!application.major) return fail("전공을 선택해 주세요.");
  if (!application.contact) return fail("연락처를 입력해 주세요.");
  return { application };
}

module.exports = { readApplication };
