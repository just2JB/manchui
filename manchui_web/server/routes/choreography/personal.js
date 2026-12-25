/** 개인 대형: 목록 · 새로 만들기 · 링크 공유 */
const crypto = require("crypto");
const express = require("express");
const { formationCreateLimiter } = require("../../middleware/rateLimits");
const { HttpError, handle } = require("../../utils/http");
const { choreographyFor, toId } = require("../../utils/formation/access");
const { createChoreography, serializeFull } = require("../../utils/formation/document");
const { listSummaries } = require("../../utils/formation/lists");

const router = express.Router();

/** 공유한 대형을 웹에서 여는 주소. 앱은 웹 주소를 모르므로 서버가 만들어 준다 */
function shareUrlOf(choreo) {
  const web = (process.env.CLIENT_URL || "").trim().replace(/\/$/, "");
  return choreo.shareKey && web ? `${web}/formation/me/${choreo._id}?key=${encodeURIComponent(choreo.shareKey)}` : null;
}

router.get("/personal", handle("개인 대형 목록을 불러오지 못했어요.", async (req, res) => {
  const choreographies = await listSummaries({ ownerId: { $in: req.actor.ids.map(toId) }, teamId: null }, (d) => ({
    shareKey: d.shareKey ?? null,
    shareUrl: shareUrlOf(d),
  }));
  res.json({ choreographies, canEdit: true });
}));

router.post("/personal", formationCreateLimiter, handle("대형을 만들지 못했어요.", async (req, res) => {
  res.status(201).json({ choreography: serializeFull(await createChoreography(req.actor, req.body), true) });
}));

/** 링크 공유 켜기 · 끄기 (주인만). 껐다 켜면 새 주소가 된다 */
router.put("/:id/share", handle("공유 설정을 바꾸지 못했어요.", async (req, res) => {
  const { choreo, owner } = await choreographyFor(req, req.params.id);
  if (!owner) throw new HttpError(403, "내 개인 대형만 공유할 수 있어요.");
  choreo.shareKey = req.body?.enabled ? choreo.shareKey || crypto.randomBytes(12).toString("base64url") : null;
  // 대형을 고친 것이 아니라서, 목록 순서(최근에 고친 순)가 바뀌지 않게 한다
  await choreo.save({ timestamps: false });
  res.json({ shareKey: choreo.shareKey, shareUrl: shareUrlOf(choreo) });
}));

module.exports = router;
