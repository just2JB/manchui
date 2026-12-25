/** 백업 남기기: 저장할 때 10분에 한 번 자동으로, 또는 "지금 버전 저장"으로 */
const ChoreographyBackup = require("../../models/ChoreographyBackup");
const { HttpError } = require("../http");
const { contentOf } = require("./document");

const AUTO_INTERVAL_MS = 10 * 60 * 1000;
/** 자동 백업은 최근 것만 둔다 */
const AUTO_KEEP = 10;
const MANUAL_MAX = 50;
const LABEL_MAX = 40;

const keep = (choreo, authorId, { kind, label }) =>
  ChoreographyBackup.create({
    choreographyId: choreo._id,
    teamId: choreo.teamId,
    kind,
    label,
    version: choreo.version,
    snapshot: contentOf(choreo),
    createdBy: authorId,
  });

const autoBackupsOf = (choreo) => ChoreographyBackup.find({ choreographyId: choreo._id, kind: "auto" }).sort({ createdAt: -1 });

/** 자동 백업 하나를 남기고 오래된 것은 지운다 */
async function writeAutoBackup(choreo, authorId, label = "") {
  await keep(choreo, authorId, { kind: "auto", label });
  const stale = await autoBackupsOf(choreo).skip(AUTO_KEEP).select("_id").lean();
  if (stale.length > 0) await ChoreographyBackup.deleteMany({ _id: { $in: stale.map((b) => b._id) } });
}

/** 마지막 자동 백업이 10분보다 오래됐으면 (바뀌기 전) 지금 모습을 남긴다 */
async function maybeAutoBackup(choreo, authorId) {
  const [last] = await autoBackupsOf(choreo).limit(1).select("createdAt").lean();
  if (last && Date.now() - new Date(last.createdAt).getTime() < AUTO_INTERVAL_MS) return;
  await writeAutoBackup(choreo, authorId);
}

/** 이름을 붙여 저장한 버전 */
async function writeManualBackup(choreo, authorId, label) {
  if ((await ChoreographyBackup.countDocuments({ choreographyId: choreo._id, kind: "manual" })) >= MANUAL_MAX) {
    throw new HttpError(400, `저장한 버전은 ${MANUAL_MAX}개까지예요. 안 쓰는 버전을 지워 주세요.`);
  }
  return keep(choreo, authorId, { kind: "manual", label: String(label ?? "").trim().slice(0, LABEL_MAX) });
}

module.exports = { writeAutoBackup, maybeAutoBackup, writeManualBackup };
