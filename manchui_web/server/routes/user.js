const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const User = require("../models/User");
const { getAccessToken, getRefreshToken } = require("../utils/getToken");
const {
  issueTokenPair,
  setAuthCookies,
  clearAuthCookies,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  verifyAccessToken,
  sanitizeUser,
  buildAuthResponse,
} = require("../utils/tokens");
const requireExecutive = require("../middleware/requireExecutive");
const requireAuth = require("../middleware/requireAuth");
const { deleteUserAvatars } = require("../utils/avatarFiles");
const { cleanupDeletedUser } = require("../utils/userCleanup");

/** 본인이 마이페이지에서 고칠 수 있는 항목만 */
const SELF_EDITABLE_FIELDS = new Set(["username", "Identification", "password"]);

function asString(value) {
  return typeof value === "string" ? value : "";
}
const kakaoAuthRouter = require("./kakaoAuth");
const emailVerificationRouter = require("./emailVerification");
const { loginLimiter, loginAccountLimiter, signupLimiter } = require("../middleware/rateLimits");
const {
  verifyEmailVerificationToken,
  normalizeEmail,
} = require("./emailVerification");

router.use(kakaoAuthRouter);
router.use(emailVerificationRouter);

async function sendAuthSuccess(res, user) {
  const { accessToken, refreshToken } = await issueTokenPair(user);
  setAuthCookies(res, accessToken, refreshToken);
  res.json(buildAuthResponse(user, accessToken));
}

router.post("/signup", signupLimiter, async (req, res) => {
  try {
    const username = asString(req.body?.username).trim();
    const email = asString(req.body?.email);
    const password = asString(req.body?.password);
    const Identification = asString(req.body?.Identification).trim();
    const emailVerificationToken = asString(req.body?.emailVerificationToken);

    if (!username || !password || !Identification) {
      return res.status(400).json({ message: "입력값을 확인해 주세요." });
    }

    if (!emailVerificationToken) {
      return res.status(400).json({ message: "이메일 인증이 필요합니다." });
    }

    let verifiedEmail;
    try {
      const payload = verifyEmailVerificationToken(emailVerificationToken);
      verifiedEmail = normalizeEmail(payload.email);
    } catch (_) {
      return res.status(401).json({
        message: "이메일 인증이 만료되었습니다. 인증번호를 다시 요청해 주세요.",
      });
    }

    const normalizedInputEmail = normalizeEmail(email);
    if (!normalizedInputEmail || normalizedInputEmail !== verifiedEmail) {
      return res.status(400).json({
        message: "인증한 이메일과 가입 이메일이 일치하지 않습니다.",
      });
    }

    const existingUser = await User.findOne({ email: normalizedInputEmail });
    if (existingUser) {
      return res.status(401).json({ message: "이미 가입된 이메일 입니다." });
    }
    const existingIdentification = await User.findOne({ Identification });
    if (existingIdentification) {
      return res.status(401).json({ message: "중복되는 아이디 입니다." });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      Identification,
      username,
      email: normalizedInputEmail,
      password: hashedPassword,
      authProvider: "local",
      emailVerified: true,
    });
    await user.save();
    res.status(201).json({ message: "계정 생성이 완료되었습니다." });
  } catch (error) {
    res.status(501).json({ message: "서버 오류가 발생하였습니다." });
  }
});

router.post("/login", loginLimiter, loginAccountLimiter, async (req, res) => {
  try {
    // 문자열만 받는다: {"$ne": null} 같은 객체로 조회 조건을 바꾸는 것을 막음
    const email = asString(req.body?.email);
    const password = asString(req.body?.password);
    if (!email || !password) {
      return res
        .status(401)
        .json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
    }
    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res
        .status(401)
        .json({ message: "이메일 또는 비밀번호가 올바르지 않습니다." });
    }

    if (user.authProvider === "kakao") {
      return res.status(401).json({
        message: "카카오 로그인으로 가입한 계정입니다. 카카오로 로그인해 주세요.",
      });
    }

    if (user.emailVerified === false) {
      return res.status(401).json({
        message: "이메일 인증이 완료되지 않은 계정입니다.",
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: "비밀번호가 틀렸습니다." });
    }

    await sendAuthSuccess(res, user);
  } catch (error) {
    console.log("서버 오류:", error.message);
    res.status(501).json({ message: "서버 오류가 발생했습니다." });
  }
});

router.post("/refresh", async (req, res) => {
  try {
    const refreshToken = getRefreshToken(req);
    const rotation = await rotateRefreshToken(refreshToken);
    if (!rotation) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "유효하지 않은 refresh 토큰입니다." });
    }

    const user = await User.findById(rotation.userId);
    if (!user) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "사용자를 찾을 수 없습니다." });
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await issueTokenPair(user);
    setAuthCookies(res, accessToken, newRefreshToken);
    res.json({
      accessToken,
      token: accessToken,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.log("refresh 오류:", error.message);
    res.status(500).json({ message: "토큰 갱신에 실패했습니다." });
  }
});

router.post("/session", async (req, res) => {
  try {
    const refreshToken = getRefreshToken(req);
    if (!refreshToken) {
      return res.status(401).json({ message: "세션 쿠키가 없습니다." });
    }

    const rotation = await rotateRefreshToken(refreshToken);
    if (!rotation) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "유효하지 않은 세션입니다." });
    }

    const user = await User.findById(rotation.userId);
    if (!user) {
      clearAuthCookies(res);
      return res.status(401).json({ message: "사용자를 찾을 수 없습니다." });
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await issueTokenPair(user);
    setAuthCookies(res, accessToken, newRefreshToken);
    res.json(buildAuthResponse(user, accessToken));
  } catch (error) {
    console.log("session 오류:", error.message);
    res.status(500).json({ message: "세션 확인에 실패했습니다." });
  }
});

router.post("/logout", async (req, res) => {
  try {
    const refreshToken = getRefreshToken(req);
    await revokeRefreshToken(refreshToken);
    clearAuthCookies(res);
    res.json({ message: "로그아웃 되었습니다." });
  } catch (error) {
    console.log("로그아웃 오류:", error.message);
    res.status(500).json({ message: "서버 오류가 발생했습니다." });
  }
});

/**
 * 본인 탈퇴. 마지막 임원진은 막는다.
 * 팀 · 예약 · 곡 추천 등 남은 것은 cleanupDeletedUser 가 정리한다.
 */
async function deleteOwnAccount(req, res) {
  try {
    const paramId = req.params.userId ?? req.params.id;
    if (String(paramId) !== String(req.userId)) {
      return res.status(403).json({ message: "본인 계정만 삭제할 수 있습니다." });
    }
    const target = await User.findById(req.userId).select("position").lean();
    if (!target) {
      return res.status(404).json({ message: "계정을 찾을 수 없습니다." });
    }
    if (await isLastExecutive(target)) {
      return res.status(400).json({
        message: "마지막 임원진은 탈퇴할 수 없어요. 다른 부원을 임원진으로 바꾼 뒤 탈퇴해 주세요.",
      });
    }
    const user = await User.findByIdAndDelete(req.userId);
    if (!user) {
      return res.status(404).json({ message: "계정을 찾을 수 없습니다." });
    }
    await revokeAllRefreshTokens(req.userId);
    await deleteUserAvatars(req.userId).catch((err) => console.error("avatar cleanup:", err?.name));
    await cleanupDeletedUser(user);
    clearAuthCookies(res);
    res.json({ message: "계정이 삭제되었습니다." });
  } catch (error) {
    res.status(500).json({ message: "서버 오류가 발생했습니다." });
  }
}

router.delete("/delete/:userId", requireAuth, deleteOwnAccount);

router.post("/verify-token", async (req, res) => {
  const token = getAccessToken(req);
  if (!token) {
    return res.status(401).json({ isVaild: false, message: "토큰이 없습니다" });
  }
  try {
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res
        .status(401)
        .json({ isVaild: false, message: "사용자를 찾을 수 없습니다." });
    }
    return res.status(201).json({
      isValid: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res
      .status(401)
      .json({ isVaild: false, message: "유효하지 않은 토큰" });
  }
});

router.post("/edit/:data", requireAuth, async (req, res) => {
  try {
    const dataName = req.params.data;
    if (!SELF_EDITABLE_FIELDS.has(dataName)) {
      return res.status(400).json({ message: "수정할 수 없는 항목입니다." });
    }
    const formData =
      req.body?.formData && typeof req.body.formData === "object" ? req.body.formData : {};
    const user = await User.findById(req.userId).select("+password");
    if (!user) {
      return res.status(404).json({ message: "계정을 찾을 수 없습니다." });
    }
    if (dataName === "password") {
      if (user.authProvider === "kakao") {
        return res.status(400).json({
          message: "카카오 전용 계정은 비밀번호를 변경할 수 없습니다.",
        });
      }
      const changePassword = asString(formData.changePassword);
      const checkPassword = asString(formData.checkPassword);
      if (!changePassword) {
        return res.status(400).json({ message: "새 비밀번호를 입력해 주세요." });
      }
      const isValidPassword = await bcrypt.compare(
        asString(formData.password),
        user.password,
      );

      if (!isValidPassword) {
        return res.status(401).json({ message: "비밀번호가 틀렸습니다." });
      }
      if (checkPassword !== changePassword) {
        return res
          .status(401)
          .json({ message: "변경될 비밀번호와 확인 비밀번호가 다릅니다." });
      }
      const hashedPassword = await bcrypt.hash(changePassword, 10);
      user.password = hashedPassword;
      await user.save();
      res.status(201).json({ message: "수정되었습니다" });
      return;
    }

    const nextValue = asString(formData[dataName]).trim();
    if (!nextValue || nextValue.length > 50) {
      return res.status(400).json({ message: "입력값을 확인해 주세요." });
    }
    if (dataName === "Identification") {
      const existingIdentification = await User.findOne({ Identification: nextValue });
      if (existingIdentification && String(existingIdentification._id) !== String(user._id)) {
        return res.status(401).json({ message: "중복되는 아이디 입니다." });
      }
    }

    user[dataName] = nextValue;
    await user.save();
    res.status(201).json({ message: "수정되었습니다" });
  } catch (error) {
    res.status(500).json({ message: "서버 오류가 발생했습니다." });
  }
});

router.post("/delete/:id", requireAuth, deleteOwnAccount);

/** --- 임원진 전용: 부원 목록·직책 변경·강제 탈퇴 --- */
const EXECUTIVE_POSITION = "임원진";

/** 임원진이 이 사람 한 명뿐인지 (그러면 지우거나 탈퇴할 수 없음) */
async function isLastExecutive(user) {
  if (user?.position !== EXECUTIVE_POSITION) return false;
  return (await User.countDocuments({ position: EXECUTIVE_POSITION })) <= 1;
}
const MEMBER_POSITION_DEFAULT = "댄서";

router.get("/admin/members", requireExecutive, async (req, res) => {
  try {
    const raw = await User.find({})
      .select("-password")
      .sort({ username: 1 })
      .lean();
    const members = raw.map((doc) => {
      let joinedAt = doc.createdAt || null;
      if (!joinedAt && doc._id?.getTimestamp) {
        try {
          joinedAt = doc._id.getTimestamp();
        } catch (_) {
          joinedAt = null;
        }
      }
      return {
        ...doc,
        joinedAt: joinedAt ? joinedAt.toISOString() : null,
      };
    });
    res.json({ members });
  } catch (error) {
    res.status(500).json({ message: "회원 목록을 불러오지 못했습니다." });
  }
});

router.patch("/admin/members/:id/position", requireExecutive, async (req, res) => {
  try {
    const { position } = req.body;
    const allowed = [EXECUTIVE_POSITION, MEMBER_POSITION_DEFAULT];
    if (!allowed.includes(position)) {
      return res.status(400).json({ message: "허용되지 않은 직책입니다." });
    }
    const targetId = req.params.id;
    if (String(req.adminUserId) === String(targetId) && position !== EXECUTIVE_POSITION) {
      return res.status(400).json({ message: "본인의 임원진 권한은 여기서 해제할 수 없습니다." });
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });
    }

    if (
      targetUser.position === EXECUTIVE_POSITION &&
      position !== EXECUTIVE_POSITION
    ) {
      const executiveCount = await User.countDocuments({
        position: EXECUTIVE_POSITION,
      });
      if (executiveCount <= 1) {
        return res
          .status(400)
          .json({ message: "최소 한 명의 임원진이 필요합니다." });
      }
    }

    targetUser.position = position;
    await targetUser.save();
    const user = targetUser.toObject();
    delete user.password;
    res.json({ message: "직책이 변경되었습니다.", user });
  } catch (error) {
    res.status(500).json({ message: "직책 변경에 실패했습니다." });
  }
});

router.delete("/admin/members/:id", requireExecutive, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (String(req.adminUserId) === String(targetId)) {
      return res.status(400).json({ message: "본인 계정은 삭제할 수 없습니다." });
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });
    }

    if (await isLastExecutive(targetUser)) {
      return res.status(400).json({
        message: "마지막 임원진 계정은 삭제할 수 없습니다.",
      });
    }

    const deleted = await User.findByIdAndDelete(targetId);
    await revokeAllRefreshTokens(targetId);
    await deleteUserAvatars(targetId).catch((err) => console.error("avatar cleanup:", err?.name));
    await cleanupDeletedUser(deleted ?? targetUser);
    res.json({ message: "회원이 삭제되었습니다." });
  } catch (error) {
    res.status(500).json({ message: "삭제에 실패했습니다." });
  }
});

module.exports = router;
module.exports.sendAuthSuccess = sendAuthSuccess;
