/**
 * 대형 댓글의 신고 · 차단.
 * 신고하면 신고한 사람에게는 바로 안 보이고, 운영자에게 메일이 간다. 메일의 주소에서 댓글을 지우거나
 * 쓴 사람이 댓글을 못 남기게 한다 (routes/formationModeration.js). 팀장 · 임원진은 신고 내용을 보지 않는다.
 */
const FormationAccount = require("../models/FormationAccount");
const FormationBlock = require("../models/FormationBlock");
const FormationReport = require("../models/FormationReport");
const { sendMail } = require("./mail");
const { signFor } = require("./purposeToken");
const { getServerUrl } = require("./emailAssets");

/** 이 계정들과 연동한 계정까지. 연동한 두 계정은 한 사람이다 */
async function withLinked(ids) {
  const accounts = await FormationAccount.find({ $or: [{ _id: { $in: ids } }, { manchuiUserId: { $in: ids } }] })
    .select("manchuiUserId")
    .lean();
  return new Set([...ids, ...accounts.flatMap((a) => [a._id, a.manchuiUserId])].filter(Boolean).map(String));
}

/** 이 사람에게 보일 댓글만: 차단한 사람이 쓴 것과 신고한 것을 뺀다 */
async function visibleTo(actor, comments) {
  if (comments.length === 0) return comments;
  const [blocks, reports] = await Promise.all([
    FormationBlock.find({ by: { $in: actor.ids } }).select("who").lean(),
    FormationReport.find({ reporterId: { $in: actor.ids }, commentId: { $in: comments.map((c) => c._id) } })
      .select("commentId")
      .lean(),
  ]);
  const blocked = blocks.length ? await withLinked(blocks.map((b) => b.who)) : new Set();
  const reported = new Set(reports.map((r) => String(r.commentId)));
  return comments.filter((c) => !blocked.has(String(c.createdBy)) && !reported.has(String(c._id)));
}

/** 댓글을 남길 수 없는 사람인지: 운영자가 막았거나, 이 개인 대형의 주인이 차단했다 */
async function isMuted(actor, ownerId) {
  const owners = ownerId ? [...(await withLinked([ownerId]))] : [];
  return Boolean(await FormationBlock.exists({ by: { $in: [null, ...owners] }, who: { $in: actor.ids } }));
}

const block = (by, who) => FormationBlock.updateOne({ by, who }, {}, { upsert: true });

const REPORT_TOKEN = "formation_report";

/** 신고를 남기고 운영자에게 알린다. 같은 사람이 같은 댓글을 다시 신고하면 한 번으로 본다 */
async function reportComment(actor, comment) {
  const key = { reporterId: actor.authorId, commentId: comment._id };
  const { upsertedId } = await FormationReport.updateOne(
    key,
    { $setOnInsert: { choreographyId: comment.choreographyId, text: comment.text, authorId: comment.createdBy } },
    { upsert: true },
  );
  if (!upsertedId) return;
  const token = signFor(REPORT_TOKEN, { reportId: String(upsertedId) }, "180d");
  await notifyOperator(`${getServerUrl()}/api/formation-moderation/report?${new URLSearchParams({ token })}`);
}

/** 댓글 내용은 메일에 넣지 않고 주소만 보낸다. 메일을 못 보내도 신고는 남아 있으므로, 신고한 사람에게는 실패로 알리지 않는다 */
async function notifyOperator(url) {
  const to = (process.env.FORMATION_REPORT_EMAIL || "").trim();
  if (!to) return console.warn("[formation] FORMATION_REPORT_EMAIL 이 비어 있어 신고를 알리지 못했어요:", url);
  await sendMail({
    to,
    subject: "[여기?] 댓글 신고가 들어왔어요",
    text: `아래 주소에서 신고된 댓글을 확인하고 처리해 주세요. 24시간 안에 처리하는 것이 좋아요.\n${url}`,
  }).catch((error) => console.error("[formation] report mail:", error?.message));
}

module.exports = { REPORT_TOKEN, withLinked, visibleTo, isMuted, block, reportComment };
