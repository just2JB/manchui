/**
 * 저장소(R2) 연결 확인. DB 는 건드리지 않는다.
 *
 *   cd manchui_web/server
 *   node scripts/checkStorage.js
 *
 * 1) 환경 변수 확인 2) 버킷 접근 3) 작은 시험 파일 올리기
 * 4) 서명 주소로 다시 받기 5) 시험 파일 지우기
 */
require("dotenv").config();
const storage = require("../services/storage");

async function main() {
  const missing = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"].filter(
    (name) => !(process.env[name] || "").trim(),
  );
  if (missing.length) {
    console.log("✗ 환경 변수가 비어 있어요:", missing.join(", "));
    process.exit(1);
  }
  console.log("✓ 환경 변수 4개 있음 (버킷:", storage.getBucket() + ")");

  await storage.checkBucket();
  console.log("✓ 버킷 접근 가능");

  const key = `healthcheck/${Date.now()}.txt`;
  const body = `manchui storage check ${new Date().toISOString()}`;
  await storage.putObject({ key, body, contentType: "text/plain" });
  console.log("✓ 시험 파일 올림:", key);

  try {
    const url = await storage.createDownloadUrl({ key, contentType: "text/plain", expiresIn: 60 });
    const res = await fetch(url);
    const text = await res.text();
    if (!res.ok || text !== body) throw new Error(`다운로드 결과가 달라요 (HTTP ${res.status})`);
    console.log("✓ 서명 주소로 다시 받기 성공");
  } finally {
    await storage.deleteObject(key);
    console.log("✓ 시험 파일 지움");
  }
  console.log("\n저장소 연결이 정상이에요.");
}

main().catch((err) => {
  console.error("✗ 실패:", err?.name || "", err?.message || err);
  if (err?.name === "InvalidAccessKeyId" || err?.name === "SignatureDoesNotMatch") {
    console.error("  → R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY 를 확인해 주세요.");
  } else if (err?.name === "NoSuchBucket" || err?.$metadata?.httpStatusCode === 404) {
    console.error("  → R2_BUCKET 이름 또는 R2_ACCOUNT_ID 를 확인해 주세요.");
  } else if (err?.$metadata?.httpStatusCode === 403) {
    console.error("  → API 토큰 권한(Object Read & Write)과 적용 버킷을 확인해 주세요.");
  }
  process.exit(1);
});
