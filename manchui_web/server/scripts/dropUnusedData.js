/**
 * 1회용: 없앤 기능의 DB 데이터를 백업한 뒤 지운다 (이슈 #16).
 *
 * 지우는 컬렉션
 *   - 가두모집 장르 투표 이벤트: eventvotes, eventcomments, eventdraws
 *   - 정기공연 조명 큐시트: lightingteams, lightingrows, lightingcues
 *   - 코드에서 이미 안 쓰는 옛 컬렉션: weeklytimetables, reservationnamelimits
 *
 * 사용법 (server 폴더에서, .env 의 MONGO_URI 사용)
 *   node scripts/dropUnusedData.js                       → 확인만: 컬렉션별 문서 수
 *   node scripts/dropUnusedData.js --yes --backup <폴더>  → 폴더에 JSON 백업 후 삭제
 *
 * 백업은 컬렉션마다 <폴더>/<컬렉션>.json (Extended JSON) 로 남는다.
 * 백업한 문서 수가 DB 와 다르면 지우지 않는다. 백업 폴더는 저장소 밖에 두고 커밋하지 않는다.
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const COLLECTIONS = [
  "eventvotes",
  "eventcomments",
  "eventdraws",
  "lightingteams",
  "lightingrows",
  "lightingcues",
  "weeklytimetables",
  "reservationnamelimits",
];

const args = process.argv.slice(2);
const confirmed = args.includes("--yes");
const backupIndex = args.indexOf("--backup");
const backupDir = backupIndex >= 0 ? args[backupIndex + 1] : null;

async function main() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI 가 설정되지 않았습니다 (.env 확인).");
  if (confirmed && !backupDir) throw new Error("삭제하려면 --backup <폴더> 로 백업 위치를 정해 주세요.");

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const { EJSON } = mongoose.mongo.BSON;
  const existing = new Set((await db.listCollections().toArray()).map((c) => c.name));
  console.log(`DB: ${db.databaseName}`);

  if (confirmed) fs.mkdirSync(backupDir, { recursive: true });

  for (const name of COLLECTIONS) {
    if (!existing.has(name)) {
      console.log(`- ${name}: 없음 (건너뜀)`);
      continue;
    }
    const docs = await db.collection(name).find({}).toArray();
    if (!confirmed) {
      console.log(`- ${name}: 문서 ${docs.length}개`);
      continue;
    }

    const file = path.join(backupDir, `${name}.json`);
    fs.writeFileSync(file, EJSON.stringify(docs, null, 2, { relaxed: false }));
    const saved = EJSON.parse(fs.readFileSync(file, "utf8"), { relaxed: false });
    const nowCount = await db.collection(name).countDocuments();
    if (saved.length !== docs.length || nowCount !== docs.length) {
      throw new Error(`${name}: 백업 문서 수가 맞지 않아 중단합니다 (백업 ${saved.length}, DB ${nowCount}).`);
    }
    await db.collection(name).drop();
    console.log(`- ${name}: 문서 ${docs.length}개 백업 → 삭제 (${file})`);
  }

  if (!confirmed) {
    console.log("\n확인만 했습니다. 지우려면: node scripts/dropUnusedData.js --yes --backup <백업 폴더>");
  }
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
