require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const app = express();
const PORT = process.env.PORT || 3000;

// 앞에 있는 프록시 수. Vercel 프록시(/api) 뒤면 Vercel + Render 라 2 (TRUST_PROXY=2)
app.set("trust proxy", Math.max(1, Number.parseInt(process.env.TRUST_PROXY, 10) || 1));

function collectAllowedOrigins() {
  const origins = new Set();
  const addOrigin = (raw) => {
    const value = (raw || "").trim().replace(/\/$/, "");
    if (value) origins.add(value);
  };

  addOrigin(process.env.CLIENT_URL);
  (process.env.CLIENT_URLS || "").split(",").forEach(addOrigin);

  const clientUrl = (process.env.CLIENT_URL || "").trim().replace(/\/$/, "");
  if (clientUrl.startsWith("https://www.")) {
    origins.add(clientUrl.replace("https://www.", "https://"));
  } else if (clientUrl.startsWith("https://")) {
    origins.add(clientUrl.replace("https://", "https://www."));
  }

  return origins;
}

const allowedOrigins = collectAllowedOrigins();

const userRouter = require("./routes/user");
const reservationRouter = require("./routes/reservation");
const joinRouter = require("./routes/join");
const teamRouter = require("./routes/team");
const practiceRouter = require("./routes/practice");
const recommendationRouter = require("./routes/recommendation");
const lotteryRouter = require("./routes/lottery");
const pollRouter = require("./routes/poll");
const archiveRouter = require("./routes/archive");
const assetsRouter = require("./routes/assets");
const avatarRouter = require("./routes/avatar");
const choreographyRouter = require("./routes/choreography");
const studioRouter = require("./routes/studio");
const formationAuthRouter = require("./routes/formationAuth");
const formationModerationRouter = require("./routes/formationModeration");

const checkCors = cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
});
// 스크립트가 읽는 요청이 아니라 화면이 폼을 보내며 넘어오는 주소. 사이트가 아닌 Origin 이 붙어 오므로 검사하지 않는다
//  - Apple 로그인: Apple 의 화면이 결과를 POST 하며 돌아온다
//  - 신고 처리: 운영자가 메일에서 연 이 서버의 화면이 자기 자신에게 POST 한다
const FORM_PATHS = ["/api/formation-auth/apple/callback", "/api/formation-moderation/report"];
app.use((req, res, next) => (FORM_PATHS.includes(req.path) ? next() : checkCors(req, res, next)));

// 보안 헤더. 아바타 · 에셋은 다른 주소(사이트)의 <img> 로 불러오므로 cross-origin 으로 연다
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// 대형 만들기 · 저장만 크게 받는다: 60명 × 200대형이면 2MB 가까이 된다 (먼저 읽은 본문은 아래 파서가 건너뛴다)
const choreographyJson = express.json({ limit: "2mb" });
app.post(["/api/choreography/team/:teamId", "/api/choreography/personal"], choreographyJson);
app.put("/api/choreography/:id", choreographyJson);

// 요청 본문 크기 (express 기본값과 같은 100kb 를 명시)
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

app.use("/api/auth", userRouter);
app.use("/api/reservation", reservationRouter);
app.use("/api/join", joinRouter);
app.use("/api/team", teamRouter);
app.use("/api/practice", practiceRouter);
app.use("/api/recommendations", recommendationRouter);
app.use("/api/lottery", lotteryRouter);
app.use("/api/poll", pollRouter);
app.use("/api/archive", archiveRouter);
app.use("/api/assets", assetsRouter);
app.use("/api/avatar", avatarRouter);
app.use("/api/choreography", choreographyRouter);
app.use("/api/studio", studioRouter);
app.use("/api/formation-auth", formationAuthRouter);
app.use("/api/formation-moderation", formationModerationRouter);

app.get("/", (req, res) => {
  res.send("만취 웹사이트의 백엔드 서버 입니다.");
});

const DB_CONNECT_TRIES = 5;
const DB_RETRY_MS = 5000;

/** 첫 연결. mongoose 는 첫 연결에 실패하면 스스로 다시 잇지 않아 몇 번 더 해 본다 (연결된 뒤 끊기면 스스로 잇는다) */
async function connectDatabase() {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await mongoose.connect(process.env.MONGO_URI);
      console.log("몽고DB와 연결성공");
      return;
    } catch (error) {
      console.log(`몽고DB와 연결실패 (${attempt}/${DB_CONNECT_TRIES})`, error);
      if (attempt >= DB_CONNECT_TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, DB_RETRY_MS));
    }
  }
}

function startServer() {
  app.listen(PORT, () => {
    console.log("Server is running");
    const { logMailStartupStatus } = require("./utils/mail");
    logMailStartupStatus();
    require("./utils/jwtSecrets").logJwtSecretStatus();
  });
}

// DB 에 연결된 뒤에 요청을 받는다. 끝내 안 되면 종료해 호스팅이 다시 켜게 한다
connectDatabase().then(startServer, () => process.exit(1));
