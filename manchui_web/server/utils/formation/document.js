/** 대형 문서 하나: 만들고, 버전을 맞춰 저장하고, 답에 싣는다 */
const Choreography = require("../../models/Choreography");
const { HttpError } = require("../http");
const { cleanChoreographyPayload } = require("./payload");
const { assertRoomForChoreography } = require("./quota");

/** 대형의 내용. 백업 · 복사에 쓰고, 답에도 그대로 싣는다 */
function contentOf(doc) {
  return {
    title: doc.title,
    stage: doc.stage,
    dancers: doc.dancers,
    formations: doc.formations,
    audioAssetId: doc.audioAssetId ? String(doc.audioAssetId) : null,
    bpm: doc.bpm ?? null,
    beatOffsetMs: doc.beatOffsetMs ?? 0,
    tempoChanges: doc.tempoChanges ?? [],
  };
}

/** owner: 보는 사람이 주인일 때만 공유 키를 알려 준다 */
function serializeFull(doc, owner = false) {
  const personal = !doc.teamId;
  return {
    _id: String(doc._id),
    teamId: doc.teamId ? String(doc.teamId) : null,
    personal,
    ownerId: doc.ownerId ? String(doc.ownerId) : null,
    shareKey: personal && owner ? doc.shareKey || null : null,
    ...contentOf(doc),
    version: doc.version,
    updatedAt: doc.updatedAt,
  };
}

/** 받은 내용을 검사 · 정리한 값. team: 팀 대형이면 그 팀(팀원 연결을 확인한다). refusal: 걸렸을 때 대신 보여 줄 말 */
function cleanContent(body, team, refusal) {
  const cleaned = cleanChoreographyPayload(body, team);
  if (!cleaned.ok) throw new HttpError(400, refusal ?? cleaned.message);
  return cleaned.value;
}

/** 새 대형: team 이 있으면 팀 대형, 없으면 이 사람의 개인 대형. 음원은 만든 뒤 그 대형에 올린다 */
async function createChoreography(actor, body, team = null) {
  const owner = team ? { teamId: team._id } : { ownerId: actor.id };
  await assertRoomForChoreography(owner);
  return Choreography.create({
    ...cleanContent(body, team),
    ...owner,
    createdBy: actor.authorId,
    updatedBy: actor.authorId,
  });
}

/** 고치는 사람이 보고 있던 버전 */
function versionFrom(body) {
  const version = Number(body?.version);
  if (!Number.isInteger(version)) throw new HttpError(400, "버전 정보가 없어요.");
  return version;
}

const conflict = (choreo) => new HttpError(409, "다른 사람이 먼저 수정했어요.", { latestVersion: choreo.version });

/** 버전이 그대로일 때만 저장한다. 그사이 다른 사람이 저장했으면 409 */
async function saveVersion(actor, choreo, version, content) {
  const updated = await Choreography.findOneAndUpdate(
    { _id: choreo._id, version },
    { $set: { ...content, updatedBy: actor.authorId }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw conflict(choreo);
  return updated;
}

module.exports = { contentOf, serializeFull, cleanContent, createChoreography, versionFrom, conflict, saveVersion };
