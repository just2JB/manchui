/**
 * 정리한 기록 파일(JSON)로 아카이브를 통째로 바꾼다.
 *
 *   node scripts/importArchive.js <기록.json>                          파일만 검사 (DB 연결 안 함)
 *   node scripts/importArchive.js <기록.json> --db                     지금 DB에 있는 기록과 비교만
 *   node scripts/importArchive.js <기록.json> --db --backup <파일> --yes   백업 → 기존 기록 전부 삭제 → 새로 넣기
 *   node scripts/importArchive.js <백업.json> --db --backup <파일> --yes   백업으로 되돌리기
 *
 * --keep <목록.json>: 지우지 않을 기존 기록. ["14|14기 운영 · 동아리 행정", …] 처럼 "기수|제목".
 * 하나라도 정확히 한 기록과 맞지 않으면 아무것도 바꾸지 않는다.
 *
 * 공지 원문이 들어 있으므로 기록 파일과 백업 파일은 저장소에 올리지 않는다.
 */
const fs = require("fs");
const path = require("path");
const ArchiveEvent = require("../models/ArchiveEvent");

const args = process.argv.slice(2);
const valueOf = (flag) => {
  const at = args.indexOf(flag);
  if (at < 0) return "";
  const value = args[at + 1];
  if (!value || value.startsWith("--")) throw new Error(`${flag} 뒤에 파일 경로가 필요합니다.`);
  return value;
};
const backupPath = valueOf("--backup");
const keepPath = valueOf("--keep");
const file = args.find((a, i) => !a.startsWith("--") && !["--backup", "--keep"].includes(args[i - 1]));
const line = (e) => `[${e.generation ?? "-"}기] ${e.title} (${e.startDate || e.eventDate || "날짜 없음"}) · 공지 ${e.notices?.length ?? 0}`;

async function main() {
  if (!file) throw new Error("기록 파일 경로를 넘겨 주세요.");
  const records = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(records) || !records.length) throw new Error("기록이 없는 파일입니다.");
  const docs = records.map((record) => new ArchiveEvent(record));
  for (const doc of docs) await doc.validate();
  console.log(`새 기록 ${docs.length}개 · 공지 ${docs.reduce((n, d) => n + d.notices.length, 0)}개`);
  docs.forEach((doc) => console.log(`+ ${line(doc)}`));
  if (!args.includes("--db")) return console.log("\n파일 검사만 했습니다. DB 비교는 --db");

  require("dotenv").config({ quiet: true });
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI 가 설정되지 않았습니다 (.env 확인).");
  const mongoose = require("mongoose");
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const old = await ArchiveEvent.find({}).lean();
    console.log(`\nDB(${mongoose.connection.host} / ${mongoose.connection.name})의 기존 기록 ${old.length}개`);
    const nameOf = (event) => `${event.generation ?? ""}|${event.title}`;
    const keepNames = keepPath ? JSON.parse(fs.readFileSync(keepPath, "utf8")) : [];
    for (const name of keepNames) {
      const hits = old.filter((event) => nameOf(event) === name).length;
      if (hits !== 1) throw new Error(`남길 기록이 ${hits}개 맞습니다 (1개여야 함): ${name}`);
    }
    const newIds = new Set(docs.map((doc) => String(doc._id)));
    const isKept = (event) => keepNames.includes(nameOf(event));
    const remove = old.filter((event) => !isKept(event) && !newIds.has(String(event._id)));
    old.filter(isKept).forEach((event) => console.log(`= 남김 ${line(event)}`));
    remove.forEach((event) => console.log(`- 지움 ${line(event)}`));
    console.log(`남김 ${keepNames.length} · 지움 ${remove.length} · 넣음 ${docs.length}`);
    if (!args.includes("--yes")) return console.log("\n확인만 했습니다. 바꾸려면 --backup <파일> --yes");
    if (!backupPath) throw new Error("--backup <파일> 이 필요합니다.");
    // 이미 있는 백업은 덮어쓰지 않는다 (wx)
    fs.writeFileSync(backupPath, JSON.stringify(old, null, 2), { flag: "wx" });
    if (JSON.parse(fs.readFileSync(backupPath, "utf8")).length !== old.length) throw new Error("백업 파일을 확인하지 못했습니다.");
    console.log(`\n백업: ${path.resolve(backupPath)}`);
    // 새 기록을 먼저 넣고, 다 들어간 뒤에 예전 기록을 지운다
    await ArchiveEvent.bulkWrite(docs.map((doc) => ({
      replaceOne: { filter: { _id: doc._id }, replacement: doc.toObject(), upsert: true },
    })));
    const { deletedCount } = await ArchiveEvent.deleteMany({ _id: { $in: remove.map((event) => event._id) } });
    console.log(`넣음 ${docs.length} · 지움 ${deletedCount} · 지금 ${await ArchiveEvent.countDocuments()}개`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
