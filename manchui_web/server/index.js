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

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

// 보안 헤더. 아바타 · 에셋은 다른 주소(사이트)의 <img> 로 불러오므로 cross-origin 으로 연다
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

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

app.get("/", (req, res) => {
  res.send("만취 웹사이트의 백엔드 서버 입니다.");
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("몽고DB와 연결성공"))
  .catch((error) => console.log("몽고DB와 연결실패", error));

app.listen(PORT, () => {
  console.log("Server is running");
  const { logMailStartupStatus } = require("./utils/mail");
  logMailStartupStatus();
  require("./utils/jwtSecrets").logJwtSecretStatus();
});
