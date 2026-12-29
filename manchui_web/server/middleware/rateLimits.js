const { ipKeyGenerator, rateLimit } = require("express-rate-limit");
const { clientIp } = require("../utils/clientIp");

/**
 * 로그인 · 인증번호 같은 API 의 반복 시도를 IP 기준으로 막는다.
 * 동아리방은 학교 와이파이처럼 여러 명이 같은 IP 를 쓸 수 있어서,
 * 맞히기 공격 대상(로그인 · 인증번호 확인 · 게스트 비밀번호)은 실패한 요청만 센다.
 */
const WINDOW_MS = 15 * 60 * 1000;

/** 방문자 IP. IPv6 는 한 집이 주소를 여러 개 쓰므로 앞부분(/56)만 본다 */
const byIp = (req) => ipKeyGenerator(clientIp(req));

/** 다음 요청까지 기다릴 초. 제한을 세지 않은 요청은 0 */
function waitSeconds(req) {
  const resetTime = req.rateLimit?.resetTime;
  return resetTime ? Math.max(0, Math.ceil((resetTime.getTime() - Date.now()) / 1000)) : 0;
}

function makeLimiter({ limit, windowMs = WINDOW_MS, failedOnly = false, message, keyGenerator = byIp, skip }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator,
    ...(skip ? { skip } : {}),
    skipSuccessfulRequests: failedOnly,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        message: message || "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
        waitSeconds: waitSeconds(req),
      });
    },
  });
}

/** 로그인: 실패 20번 / 15분 */
const loginLimiter = makeLimiter({
  limit: 20,
  failedOnly: true,
  message: "로그인 시도가 너무 많습니다. 15분 뒤 다시 시도해 주세요.",
});

/** 로그인: 같은 계정(이메일)에 실패 10번 / 15분. IP 를 바꿔 가며 한 계정을 맞히는 것을 막는다 */
const loginAccountLimiter = makeLimiter({
  limit: 10,
  failedOnly: true,
  message: "이 계정의 로그인 시도가 너무 많습니다. 15분 뒤 다시 시도해 주세요.",
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    return `login:${email.trim().toLowerCase()}`;
  },
});

/** 비밀번호 바꾸기: 한 사람이 실패 10번 / 15분. 로그인된 채 둔 기기에서 지금 비밀번호를 맞혀 보는 것을 막는다. requireAuth 뒤에 둔다 */
const passwordChangeLimiter = makeLimiter({
  limit: 10,
  failedOnly: true,
  skip: (req) => req.params.data !== "password",
  keyGenerator: (req) => `password:${req.userId}`,
  message: "비밀번호를 여러 번 잘못 넣었습니다. 15분 뒤 다시 시도해 주세요.",
});

/** 이메일 회원가입 완료: 20번 / 15분 */
const signupLimiter = makeLimiter({ limit: 20 });

/** 카카오 회원가입 완료: 20번 / 15분 (이메일 가입과 따로 센다) */
const kakaoSignupLimiter = makeLimiter({ limit: 20 });

/** 인증번호 발송: 10번 / 15분 (이메일마다 60초 대기는 따로 있다) */
const emailSendLimiter = makeLimiter({
  limit: 10,
  message: "인증번호 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
});

/** 인증번호 확인: 실패 30번 / 15분 (이메일마다 시도 횟수 제한은 따로 있다) */
const emailVerifyLimiter = makeLimiter({
  limit: 30,
  failedOnly: true,
  message: "인증 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.",
});

/** 일정 투표 게스트 로그인: 실패 30번 / 15분 */
const pollGuestLimiter = makeLimiter({ limit: 30, failedOnly: true });

/** 가입 신청: 100번 / 15분. 모집 행사장에서는 여러 명이 같은 와이파이로 신청하므로 넉넉히 둔다 */
const joinApplyLimiter = makeLimiter({
  limit: 100,
  message: "신청이 한꺼번에 몰리고 있어요. 잠시 후 다시 시도해 주세요.",
});

/** 가입 확인: 실패(없는 학번) 60번 / 15분. 학번을 차례로 넣어 신청자를 찾아내는 것을 막는다 */
const joinCheckLimiter = makeLimiter({
  limit: 60,
  failedOnly: true,
  message: "확인 요청이 너무 많아요. 15분 뒤 다시 시도해 주세요.",
});

/** 곡 추천 링크 미리보기 · 등록 · 수정: 한 사람이 60번 / 15분 (서버가 바깥 사이트에 대신 요청한다). requireAuth 뒤에 둔다 */
const linkPreviewLimiter = makeLimiter({
  limit: 60,
  keyGenerator: (req) => `preview:${req.userId}`,
});

/** 빈 방 찾기: 한 사람이 1번 / 10초, 임원진은 제한 없음 (서버가 네이버 · 카카오톡 채널에 대신 묻는다). req.isExecutive 를 정한 뒤에 둔다 */
const roomFindLimiter = makeLimiter({
  limit: 1,
  windowMs: 10 * 1000,
  skip: (req) => req.isExecutive === true,
  message: "10초에 한 번만 찾을 수 있어요. 잠시 후 다시 눌러 주세요.",
  keyGenerator: (req) => `rooms:${req.userId}`,
});

/** 연습실 예약: 한 사람이 30번 / 15분. 예약은 한 건씩 차례로 처리해서, 한 사람이 줄을 다 차지할 수 있다. requireAuth 뒤에 둔다 */
const bookingLimiter = makeLimiter({
  limit: 30,
  keyGenerator: (req) => `booking:${req.userId}`,
});

/** 대형 앱의 로그인 마무리: 실패 30번 / 15분 */
const formationAuthLimiter = makeLimiter({ limit: 30, failedOnly: true });

const byActor = (req) => `formation:${req.actor.authorId}`;

/** 로그인 방법 연결 · 풀기: 한 사람이 30번 / 15분. requireFormationAuth 뒤에 둔다 */
const formationConnectLimiter = makeLimiter({ limit: 30, keyGenerator: byActor });

/** 대형 저장: 한 사람이 900번 / 15분 (편집기는 고치는 동안 1초쯤에 한 번 저장한다). requireFormationAuth 뒤에 둔다 */
const formationSaveLimiter = makeLimiter({ limit: 900, keyGenerator: byActor });

/** 대형 · 저장한 버전 · 음원 만들기: 한 사람이 120번 / 15분. requireFormationAuth 뒤에 둔다 */
const formationCreateLimiter = makeLimiter({ limit: 120, keyGenerator: byActor });

/** CSP 위반 기록: 방문자마다 30번 / 1분. 넘친 것은 읽지 않고 204 로 끝낸다 (보낸 브라우저는 답을 보지 않는다) */
const cspReportLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: byIp,
  standardHeaders: false,
  legacyHeaders: false,
  handler: (_req, res) => res.status(204).end(),
});

module.exports = {
  cspReportLimiter,
  formationAuthLimiter,
  formationConnectLimiter,
  formationSaveLimiter,
  formationCreateLimiter,
  loginLimiter,
  loginAccountLimiter,
  passwordChangeLimiter,
  signupLimiter,
  kakaoSignupLimiter,
  emailSendLimiter,
  emailVerifyLimiter,
  pollGuestLimiter,
  joinApplyLimiter,
  joinCheckLimiter,
  linkPreviewLimiter,
  roomFindLimiter,
  bookingLimiter,
  waitSeconds,
};
