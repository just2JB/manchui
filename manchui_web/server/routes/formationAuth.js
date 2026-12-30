/**
 * 대형 앱 계정 API: 구글 · 카카오 · Apple 로그인, 한 계정에 여러 회사 연결, 만취 계정과 1:1 연동. 대형 앱과 대형 웹(/formation)이 함께 쓴다.
 * 대형 앱 · 대형 웹은 만취와 따로 된 서비스라, 거기에 보이는 말에는 만취라는 이름을 쓰지 않는다.
 *
 * 앱 로그인: 앱이 브라우저 창으로 /:provider/start 를 연다 → 구글 · 카카오 · Apple → /:provider/callback
 *   → 표(ticket)를 들고 앱으로 → 앱이 /exchange 로 로그인 (표와 비밀값의 관계는 utils/formation/appReturn.js)
 * 로그인 방법 연결도 같은 길이다: /start 에 지금 계정(connect)을 적는다 → 그 회사로 로그인하면 연결할 표(connect)를 들고 돌아간다
 *   → 앱이 지금 로그인으로 POST /me/providers. 창에는 앱의 로그인이 없어서 여기서 두 계정이 만난다
 * 동아리방에서 대형 웹으로 바로 들어가는 길은 utils/formation/clubEntry.js 에 있다: /club/ticket → /club/enter
 * 연동은 만취 웹에서만 시작한다: 마이페이지 → /link/web/start → /link/web/go → 구글 · 카카오 · Apple → /:provider/callback → 마이페이지
 */
const crypto = require("crypto");
const express = require("express");
const FormationAccount = require("../models/FormationAccount");
const User = require("../models/User");
const requireAuth = require("../middleware/requireAuth");
const requireFormationAuth = require("../middleware/requireFormationAuth");
const { formationAuthLimiter, formationConnectLimiter } = require("../middleware/rateLimits");
const { requireAppAccount } = requireFormationAuth;
const { providers, providerOf, fetchProfile } = require("../services/socialLogin");
const { handle } = require("../utils/http");
const { getAccessToken, getRefreshToken } = require("../utils/getToken");
const { verifyAccessToken, cookieOptions } = require("../utils/tokens");
const { signFor, readFor } = require("../utils/purposeToken");
const { allowedReturn, isChallenge, markOf, matchesMark, withParams, sendOut, sendWeb, sendBack } = require("../utils/formation/appReturn");
const { showLoginPage } = require("../utils/formation/loginPage");
const { createOnce } = require("../utils/formation/once");
const { inLang } = require("../utils/formation/english");
const { giveTicket, enter } = require("../utils/formation/clubEntry");
const { clubUrl } = require("../utils/formation/webUrl");
const {
  startFormationSession,
  resumeFormationSession,
  hasFormationSession,
  endOtherFormationSessions,
  endFormationSession,
  clearFormationCookie,
} = require("../utils/formation/session");
const {
  AccountError,
  EXPIRED,
  hasLogin,
  findOrCreateAccount,
  assertFree,
  linkAccounts,
  unlinkWhere,
  connectAccounts,
  disconnectProvider,
  deleteAccount,
  onAppleNotice,
  describeAccount,
  describeMember,
} = require("../utils/formation/accounts");

const router = express.Router();

/** 로그인 창에 보일 말: 앱 · 웹이 lang 으로 알려 준다. 모르면 브라우저의 말 */
const langOf = (req) => ((req.query.lang ? req.query.lang === "en" : !req.acceptsLanguages("ko")) ? "en" : "ko");

/** 돌아갈 곳을 모를 때: 창에 까닭만 보인다 */
const showText = (res, message, lang) => showLoginPage(res.status(400), { title: inLang(lang, message), lang });

/** 앱이 브라우저 창을 열기 전에 서버를 깨우는 주소. providers: 키를 넣어 지금 쓸 수 있는 로그인 */
router.get("/ready", (_req, res) => {
  res.json({ ready: true, providers: Object.keys(providers).filter((name) => providers[name].isOpen()) });
});

/* ───────── 동아리방에서 바로 들어가기 (clubEntry.js) ───────── */

/** 대형 웹의 로그인 화면에서 동아리 계정을 골랐다: 동아리방에 로그인하고, 옛 주소(/formation/…)를 거쳐 표를 들고 돌아온다 */
router.get("/club/start", (req, res) => {
  const { to } = req.query;
  const from = `/formation${typeof to === "string" && to.startsWith("/") ? to : ""}`;
  res.redirect(`${clubUrl()}/club/login?${new URLSearchParams({ from })}`);
});

router.post("/club/ticket", requireAuth, handle("대형을 열지 못했어요.", async (req, res) => {
  const ticket = await giveTicket(req.userId, getRefreshToken(req));
  if (!ticket) return res.status(401).json({ message: "로그인이 필요합니다." });
  res.json({ ticket });
}));

router.post("/club/enter", formationAuthLimiter, handle("로그인하지 못했어요.", async (req, res) => {
  res.json(await enter(req, res));
}));

/* ───────── 구글 · 카카오 · Apple 로 보내고 받기 ───────── */

/**
 * 앱의 웹 빌드는 이 주소를 작은 창으로 열고, 창을 연 쪽(window.opener)에 결과를 넘긴다.
 * helmet 이 붙이는 COOP same-origin 은 그 연결을 끊는다. 보여 주는 것 없이 보내기만 하는 주소라 빼도 된다
 */
const keepOpener = (_req, res, next) => {
  res.removeHeader("Cross-Origin-Opener-Policy");
  next();
};

const isAccountId = (value) => typeof value === "string" && /^[0-9a-f]{24}$/.test(value);
/** 안 됐을 때 들고 돌아갈 것 (appReturn.js 의 sendBack) */
const failure = ({ connect }, message) => ({ error: message, ...(connect && { connect: "" }) });

/** connect: 이 계정에 연결할 표를 받아 간다. 누구나 적을 수 있지만, 표는 그 계정으로 로그인한 시작한 앱만 쓸 수 있다 */
router.get("/:provider/start", keepOpener, (req, res) => {
  const provider = providerOf(req.params.provider);
  const returnUrl = allowedReturn(req.query.return);
  const lang = langOf(req);
  const { challenge, connect } = req.query;
  const isRight = provider && returnUrl && isChallenge(challenge) && (connect === undefined || isAccountId(connect));
  if (!isRight) return showText(res, "로그인 주소가 올바르지 않아요. 처음부터 다시 시도해 주세요.", lang);
  if (!provider.isOpen()) return sendBack(res, returnUrl, failure({ connect }, `${provider.label} 로그인을 아직 쓸 수 없어요.`), lang);
  const nonce = crypto.randomBytes(16).toString("hex");
  const trip = { provider: req.params.provider, mark: markOf(challenge), returnUrl, nonce, lang, connect };
  const state = signFor("formation_login", trip, "10m");
  sendOut(res, returnUrl, provider.authorizeUrl({ state, nonce }), provider.label, { lang, connect: Boolean(connect) });
});

/** 같은 로그인 결과가 두 번 오면 처음 것을 준다. 표는 시작한 앱만 쓸 수 있어 두 번 주어도 된다 */
const answerOnce = createOnce({ ttlMs: 60 * 1000, max: 200 });

async function onCallback(req, res) {
  const name = req.params.provider;
  const answer = (req.method === "POST" ? req.body : req.query) || {};
  const login = readFor("formation_login", answer.state);
  const link = login ? null : readFor("formation_web_link", answer.state);
  const state = login || link;
  if (!state || state.provider !== name) return showText(res, "시간이 지났어요. 이 창을 닫고 처음부터 다시 해 주세요.", langOf(req));

  const fail = (message) =>
    login ? sendBack(res, login.returnUrl, failure(login, message), login.lang) : sendWeb(res, webLinkUrl({ formationLinkError: message }), message);
  try {
    if (link && !webNonceMatches(req, link.nonce)) return fail("연동을 시작한 브라우저에서 다시 시도해 주세요.");
    if (answer.error || typeof answer.code !== "string") return fail(state.connect ? "연결을 취소했어요." : "로그인을 취소했어요.");
    const ticket = await answerOnce(`${state.nonce} ${answer.code}`, async () => {
      const profile = await fetchProfile(name, { code: answer.code, nonce: state.nonce, user: answer.user, club: Boolean(link) });
      return login ? ticketFor(login, profile) : linkFromWeb(link, profile);
    });
    if (login) sendBack(res, login.returnUrl, login.connect ? { connect: ticket } : { ticket }, login.lang);
    else sendWeb(res, webLinkUrl({ formationLink: "success" }), "연동했어요");
  } catch (error) {
    if (error instanceof AccountError) return fail(error.message);
    console.error(`formation ${name} callback:`, error?.message);
    // 우리 키나 id 를 그 회사가 받지 않았다: 다시 해도 되지 않는다
    if (/invalid_client/.test(error?.message)) return fail(`${providers[name].label} 로그인을 아직 쓸 수 없어요.`);
    fail(state.connect ? "연결하지 못했어요. 잠시 뒤 다시 해 주세요." : "로그인하지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
}
router.route("/:provider/callback").all(keepOpener).get(onCallback).post(onCallback);

/** Apple 이 서버로 바로 보내는 계정 변경 알림. 한국 개발자는 이 주소를 Apple 에 등록해야 한다 */
router.post("/apple/notifications", formationAuthLimiter, async (req, res) => {
  let notice;
  try {
    notice = await providers.apple.readNotice(req.body?.payload);
  } catch (error) {
    console.error("apple notice:", error?.message);
    return res.sendStatus(400);
  }
  await onAppleNotice(notice);
  res.sendStatus(200);
});

/* ───────── 앱 로그인 ───────── */

/** 앱이 로그인으로 바꿀 표, 또는 지금 계정(connect)에 연결할 표 */
async function ticketFor({ provider, mark, lang, connect }, profile) {
  // 이름을 받지 못한 사람에게 붙는 "이름 없음" 도 그 말로 남긴다
  const person = { ...profile, name: inLang(lang, profile.name) };
  const account = await findOrCreateAccount(provider, person, { connecting: Boolean(connect) });
  const ticket = { accountId: String(account._id), mark, provider, who: markOf(profile.id) };
  if (!connect) return signFor("formation_ticket", ticket, "3m");
  // 합칠지 물어보는 동안에도 쓸 수 있게 길게 둔다
  return signFor("formation_connect_ticket", { ...ticket, into: connect }, "10m");
}

router.post("/exchange", formationAuthLimiter, handle("로그인하지 못했어요.", async (req, res) => {
  const ticket = readFor("formation_ticket", req.body?.ticket);
  if (!ticket || !matchesMark(req.body?.verifier, ticket.mark)) return res.status(401).json({ message: EXPIRED });
  const account = await FormationAccount.findById(ticket.accountId);
  if (!account || !hasLogin(account, ticket.provider, ticket.who)) return res.status(401).json({ message: EXPIRED });
  res.json({ accessToken: await startFormationSession(res, account._id), account: await describeAccount(account) });
}));

router.post("/refresh", handle("로그인 확인에 실패했습니다.", async (req, res) => {
  const session = await resumeFormationSession(req);
  const isThere = session?.memberId ? User.exists({ _id: session.memberId }) : FormationAccount.exists({ _id: session?.accountId });
  if (!session || !(await isThere)) {
    clearFormationCookie(res);
    return res.status(401).json({ message: "로그인이 필요합니다." });
  }
  res.json({ accessToken: session.commit(res) });
}));

router.post("/logout", handle("로그아웃하지 못했어요.", async (req, res) => {
  await endFormationSession(req, res);
  res.json({ message: "로그아웃했어요." });
}));

router.get("/me", requireFormationAuth, handle("계정을 불러오지 못했어요.", async (req, res) => {
  const { kind, accountId, memberId } = req.actor;
  const found = kind === "account" ? await FormationAccount.findById(accountId) : await User.findById(memberId).select("username Identification").lean();
  if (!found) return res.status(401).json({ message: "계정을 찾을 수 없어요." });
  res.json({ account: kind === "account" ? await describeAccount(found) : describeMember(found) });
}));

router.delete("/me", requireFormationAuth, requireAppAccount, handle("계정을 지우지 못했어요.", async (req, res) => {
  await deleteAccount(req.actor.accountId);
  clearFormationCookie(res);
  res.json({ message: "계정을 지웠어요." });
}));

/* ───────── 로그인 방법: 연결 · 풀기 ───────── */

const requireSession = async (req, res, next) =>
  (await hasFormationSession(req, req.actor.accountId)) ? next() : res.status(401).json({ message: "로그인이 필요합니다." });
const forLogins = [requireFormationAuth, requireAppAccount, formationConnectLimiter, requireSession];

/**
 * 연결하러 다녀온 표를 쓴다. 쓰던 계정이면 409 와 함께 무엇이 들었는지(other)를 주고, merge 를 넣어 다시 부르면 합친다.
 * 401 은 로그인이 풀렸을 때만 준다: 앱이 로그인을 새로 이어 다시 보낸다.
 */
router.post("/me/providers", ...forLogins, handle("연결하지 못했어요.", async (req, res) => {
  const { ticket: raw, verifier, merge } = req.body || {};
  const ticket = readFor("formation_connect_ticket", raw);
  if (!ticket || !matchesMark(verifier, ticket.mark)) throw new AccountError(EXPIRED);
  if (ticket.into !== req.actor.accountId) throw new AccountError("연결을 시작한 계정으로 다시 로그인해 주세요.");
  const { provider, who, accountId: otherId } = ticket;
  const account = await connectAccounts(ticket.into, { provider, otherId, who }, { merge: merge === true });
  res.json({ account: await describeAccount(account) });
}));

/** 뗀 회사로 로그인해 둔 기기가 남지 않게, 이 기기만 두고 로그아웃한다 */
router.delete("/me/providers/:provider", ...forLogins, handle("연결을 풀지 못했어요.", async (req, res) => {
  if (!providerOf(req.params.provider)) return res.status(400).json({ message: "연결을 풀지 못했어요." });
  const account = await disconnectProvider(req.actor.accountId, req.params.provider);
  await endOtherFormationSessions(req, account._id);
  res.json({ account: await describeAccount(account) });
}));

/** 연동 풀기: 대형 서비스 · 만취 웹 어느 쪽에서든 */
router.delete("/link", requireFormationAuth, handle("연동을 풀지 못했어요.", async (req, res) => {
  await unlinkWhere(req.actor.kind === "account" ? { _id: req.actor.accountId } : { manchuiUserId: req.actor.memberId });
  res.json({ message: "연동을 풀었어요." });
}));

/* ───────── 연동: 만취 웹 마이페이지에서만 시작한다 ───────── */

const NONCE_COOKIE = "formationLinkNonce";
const NONCE_PATH = "/api/formation-auth";
const NONCE_MS = 10 * 60 * 1000;

function webNonceMatches(req, nonce) {
  const got = Buffer.from(String(req.cookies?.[NONCE_COOKIE] || ""));
  const want = Buffer.from(String(nonce || ""));
  return got.length > 0 && got.length === want.length && crypto.timingSafeEqual(got, want);
}

const webLinkUrl = (params) => withParams(`${clubUrl()}/club/mypage/profile`, params);

async function linkFromWeb(state, profile) {
  // 연동할 수 없는 만취 계정이면 대형 앱 계정을 새로 만들지도 않는다
  const account = await FormationAccount.findOne({ [`${state.provider}Id`]: profile.id }).select("_id").lean();
  await assertFree(state.userId, account?._id);
  await linkAccounts((await findOrCreateAccount(state.provider, profile))._id, state.userId);
}

/** 지금 연동된 대형 앱 계정 */
router.get("/link", requireAuth, handle("연동 정보를 불러오지 못했어요.", async (req, res) => {
  const account = await FormationAccount.findOne({ manchuiUserId: req.userId });
  if (!account) return res.json({ account: null });
  const { name, email, providers } = await describeAccount(account);
  res.json({ account: { name, email, providers } });
}));

router.post("/link/web/start", requireAuth, handle("연동을 시작하지 못했어요.", async (req, res) => {
  const provider = providerOf(req.body?.provider);
  if (!provider) return res.status(400).json({ message: "연동을 시작하지 못했어요." });
  if (!provider.isOpen()) return res.status(503).json({ message: `${provider.label} 로그인을 아직 쓸 수 없어요.` });
  await assertFree(req.userId);
  const nonce = crypto.randomBytes(16).toString("hex");
  const state = signFor("formation_web_link", { provider: req.body.provider, userId: String(req.userId), nonce }, "10m");
  // 쿠키는 주소창 이동(아래 go)에서 둔다: fetch 응답 쿠키는 iOS Safari 가 막을 수 있다
  res.json({ startPath: `/api/formation-auth/link/web/go?${new URLSearchParams({ state })}` });
}));

/** 주소창 이동: 로그인한 그 사람의 브라우저인지 확인하고 확인용 쿠키를 둔 뒤 구글 · 카카오 · Apple 로 */
router.get("/link/web/go", (req, res) => {
  const state = readFor("formation_web_link", req.query.state);
  if (!state) return res.redirect(webLinkUrl({ formationLinkError: EXPIRED }));
  let viewer = null;
  try {
    viewer = verifyAccessToken(getAccessToken(req)).userId;
  } catch {
    viewer = null;
  }
  if (String(viewer) !== state.userId) {
    return res.redirect(webLinkUrl({ formationLinkError: "로그인 상태를 확인하지 못했어요. 새로 고친 뒤 다시 연동해 주세요." }));
  }
  const provider = providerOf(state.provider);
  // Apple 처럼 다른 사이트에서 POST 로 돌아오면 lax 쿠키는 실려 오지 않는다
  const crossSite = provider.formPost ? { sameSite: "none", secure: true } : {};
  res.cookie(NONCE_COOKIE, state.nonce, { ...cookieOptions(NONCE_MS, NONCE_PATH), ...crossSite });
  res.redirect(provider.authorizeUrl({ state: req.query.state, nonce: state.nonce, club: true }));
});

module.exports = router;
