const Asset = require("../../models/Asset");
const Choreography = require("../../models/Choreography");
const ChoreographyBackup = require("../../models/ChoreographyBackup");
const RefreshToken = require("../../models/RefreshToken");

/** 대형 앱 계정의 _id 가 적히는 곳. 새로 생기면 여기에도 더한다 */
const HELD = [
  [Choreography, "ownerId"],
  [Choreography, "createdBy"],
  [Choreography, "updatedBy"],
  [Choreography, "deletedBy"],
  [ChoreographyBackup, "createdBy"],
  [Asset, "uploadedBy"],
  // 그 계정으로 로그인해 둔 기기는 로그아웃하지 않고 새 계정으로 이어진다: 아직 보내지 못한 변경을 그대로 보낼 수 있다
  [RefreshToken, "userId"],
];

/** 계정을 합칠 때 from 의 것을 모두 to 에게 넘긴다. 여러 번 불러도 된다 */
async function handOver(from, to) {
  // 고친 때(updatedAt)는 그대로 둔다: 목록은 최근에 고친 순이다
  for (const [Model, field] of HELD) await Model.updateMany({ [field]: from }, { [field]: to }, { timestamps: false });
}

module.exports = { handOver };
