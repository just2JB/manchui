/**
 * 대형 댓글의 차단 목록(내 것)과, 운영자가 신고 메일에서 여는 처리 화면.
 * 신고 · 차단 자체는 댓글을 볼 수 있는 사람만 할 수 있어 routes/choreography.js 에 있다.
 */
const express = require("express");
const mongoose = require("mongoose");
const Choreography = require("../models/Choreography");
const FormationBlock = require("../models/FormationBlock");
const FormationComment = require("../models/FormationComment");
const FormationReport = require("../models/FormationReport");
const requireFormationAuth = require("../middleware/requireFormationAuth");
const { authorMap } = require("../utils/formationAuthors");
const { REPORT_TOKEN, block, withLinked } = require("../utils/formationModeration");
const { readFor } = require("../utils/purposeToken");
const { LEFT_MEMBER } = require("../utils/userCleanup");

const router = express.Router();

router.get("/blocks", requireFormationAuth, async (req, res) => {
  const blocks = await FormationBlock.find({ by: { $in: req.actor.ids } }).sort({ createdAt: -1 }).lean();
  const names = await authorMap(blocks.map((b) => b.who));
  res.json({ blocks: blocks.map((b) => ({ _id: String(b._id), name: names.get(String(b.who))?.name || LEFT_MEMBER })) });
});

router.delete("/blocks/:id", requireFormationAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "차단한 사람을 찾을 수 없어요." });
  await FormationBlock.deleteOne({ _id: req.params.id, by: { $in: req.actor.ids } });
  res.json({ message: "차단을 풀었어요." });
});

/* ───────── 운영자의 신고 처리 화면 ───────── */

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const page = (body) => `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>댓글 신고</title>
<style>body{max-width:560px;margin:0 auto;padding:24px;font:16px/1.6 sans-serif;color:#111}blockquote{margin:16px 0;padding:14px 16px;border-radius:12px;background:#f1f1f3;white-space:pre-wrap;overflow-wrap:anywhere}dt{color:#666;font-size:14px}dd{margin:0 0 10px}button{width:100%;height:48px;margin-top:10px;border:0;border-radius:12px;background:#111;color:#fff;font:inherit;font-weight:700}button.sub{background:#e4e4e7;color:#111}</style>
<h1 style="font-size:20px">댓글 신고</h1>${body}</html>`;

/** 메일의 주소가 가리키는 신고. 기간이 지났거나 지워졌으면 답하고 null */
async function loadReport(req, res, token) {
  const reportId = readFor(REPORT_TOKEN, token)?.reportId;
  const report = reportId && (await FormationReport.findById(reportId).lean());
  if (!report) res.status(404).send(page("<p>이미 지워졌거나 기간이 지난 신고예요.</p>"));
  return report || null;
}

async function showReport(res, report, token, done = "") {
  const [names, comment, choreo, reports, banned] = await Promise.all([
    authorMap([report.authorId]),
    FormationComment.exists({ _id: report.commentId }),
    Choreography.findById(report.choreographyId).select("title").lean(),
    FormationReport.countDocuments({ commentId: report.commentId }),
    FormationBlock.exists({ by: null, who: { $in: [...(await withLinked([report.authorId]))] } }),
  ]);
  const button = (action, label, sub) =>
    `<form method="post"><input type="hidden" name="token" value="${escapeHtml(token)}"><button name="action" value="${action}"${sub ? ' class="sub"' : ""}>${label}</button></form>`;
  res.send(
    page(`${done ? `<p role="status"><strong>${done}</strong></p>` : ""}
<blockquote>${escapeHtml(report.text)}</blockquote>
<dl><dt>쓴 사람</dt><dd>${escapeHtml(names.get(String(report.authorId))?.name || LEFT_MEMBER)}</dd>
<dt>대형</dt><dd>${escapeHtml(choreo?.title || "지워진 대형")}</dd>
<dt>신고</dt><dd>${reports}명 · ${report.createdAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</dd></dl>
${comment ? button("delete", "댓글 지우기") : "<p>이 댓글은 지워졌어요.</p>"}
${banned ? button("unban", "다시 댓글을 남길 수 있게 하기", true) : button("ban", "이 사람이 댓글을 못 남기게 하기", true)}`),
  );
}

// 메일 앱이 주소를 미리 열어 보기도 하므로, 여는 것만으로는 아무것도 바꾸지 않는다
router.get("/report", async (req, res) => {
  const report = await loadReport(req, res, req.query.token);
  if (report) await showReport(res, report, req.query.token);
});

const ACTIONS = {
  delete: async (report) => {
    await FormationComment.deleteOne({ _id: report.commentId });
    return "댓글을 지웠어요.";
  },
  ban: async (report) => {
    await block(null, report.authorId);
    return "이제 이 사람은 댓글을 남길 수 없어요.";
  },
  unban: async (report) => {
    await FormationBlock.deleteMany({ by: null, who: { $in: [...(await withLinked([report.authorId]))] } });
    return "다시 댓글을 남길 수 있어요.";
  },
};

router.post("/report", async (req, res) => {
  const report = await loadReport(req, res, req.body?.token);
  if (!report) return;
  const act = Object.hasOwn(ACTIONS, String(req.body.action)) ? ACTIONS[req.body.action] : null;
  await showReport(res, report, req.body.token, act ? await act(report) : "");
});

module.exports = router;
