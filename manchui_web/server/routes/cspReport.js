const express = require("express");
const { cspReportLimiter } = require("../middleware/rateLimits");
const { createDedupe, readViolations } = require("../utils/cspReport");

/**
 * CSP 위반 기록을 모으는 곳 (client/vercel.json 의 report-uri · report-to).
 * 브라우저가 스스로 보내고 답은 보지 않는다. 그래서 무엇이 와도 204 로 끝내고, 받은 것을 돌려보내지 않는다.
 */
const router = express.Router();

// report-uri 는 application/csp-report 로, Reporting API 는 application/reports+json 으로 여러 건을 묶어 보낸다.
// 한 건마다 정책 전체(1KB 남짓)가 실려 와서, 묶음이 잘리지 않을 만큼만 받는다
const readBody = express.json({
  type: ["application/csp-report", "application/reports+json", "application/json"],
  limit: "64kb",
});

// 같은 위반은 10분에 한 줄만: 한 화면이 쉬지 않고 보내도 Render 로그가 덮이지 않게
const isNew = createDedupe({ ttlMs: 10 * 60 * 1000, max: 500 });

router.post("/", cspReportLimiter, readBody, (req, res) => {
  for (const line of readViolations(req.body)) {
    if (isNew(line)) console.warn("csp violation:", line);
  }
  res.status(204).end();
});

// 깨진 본문 · 너무 큰 본문도 204. 너무 커서 버린 것은 있었다는 것만 남긴다
router.use((error, _req, res, _next) => {
  if (error?.type === "entity.too.large" && isNew("too-large")) {
    console.warn("csp violation: 본문이 너무 커서 버림", error.length);
  }
  res.status(204).end();
});

module.exports = router;
