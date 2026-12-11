/**
 * 파일 저장소 (Cloudflare R2, S3 호환 API).
 *
 * 버킷은 비공개로 두고, 파일은 서버가 권한을 확인한 뒤 짧게 유효한
 * 서명 URL 로만 올리고 받는다. 비밀 키는 서버 환경 변수에만 둔다.
 *
 * 필요한 환경 변수: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
 */
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  CopyObjectCommand,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

let client = null;

/** "https://<id>.r2.cloudflarestorage.com" 처럼 주소째 넣어도 계정 ID만 쓴다 */
function normalizeAccountId(raw) {
  return String(raw || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .split(/[./]/)[0];
}

function readConfig() {
  return {
    accountId: normalizeAccountId(process.env.R2_ACCOUNT_ID),
    accessKeyId: (process.env.R2_ACCESS_KEY_ID || "").trim(),
    secretAccessKey: (process.env.R2_SECRET_ACCESS_KEY || "").trim(),
    bucket: (process.env.R2_BUCKET || "").trim(),
  };
}

function isStorageConfigured() {
  const c = readConfig();
  return Boolean(c.accountId && c.accessKeyId && c.secretAccessKey && c.bucket);
}

function getBucket() {
  return readConfig().bucket;
}

function getClient() {
  if (!isStorageConfigured()) {
    const err = new Error("파일 저장소가 설정되지 않았습니다.");
    err.code = "STORAGE_NOT_CONFIGURED";
    throw err;
  }
  if (!client) {
    const c = readConfig();
    client = new S3Client({
      region: "auto",
      endpoint: `https://${c.accountId}.r2.cloudflarestorage.com`,
      // https://<계정>.r2.cloudflarestorage.com/<버킷>/<키> 형태로 고정
      forcePathStyle: true,
      credentials: {
        accessKeyId: c.accessKeyId,
        secretAccessKey: c.secretAccessKey,
      },
    });
  }
  return client;
}

/** 브라우저가 직접 올릴 PUT 주소. 종류·크기를 서명에 넣어 다른 파일로 바꿔치기 못하게 한다. */
async function createUploadUrl({ key, contentType, contentLength, expiresIn = 300 }) {
  const command = new PutObjectCommand({
    Bucket: getBucket(),
    Key: key,
    ContentType: contentType,
    ContentLength: contentLength,
  });
  return getSignedUrl(getClient(), command, {
    expiresIn,
    signableHeaders: new Set(["content-type", "content-length"]),
  });
}

/**
 * 재생·다운로드용 GET 주소.
 * signingDate 를 같은 값으로 주면 그동안 주소가 똑같이 나와 브라우저가 파일을 저장해 두고 쓴다.
 */
/** Content-Disposition 의 filename="" 에 넣을 영문 대체 이름 */
function asciiFileName(name) {
  const safe = String(name).replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return safe.trim() || "audio";
}

async function createDownloadUrl({
  key,
  fileName,
  contentType,
  cacheControl,
  expiresIn = 3600,
  signingDate,
  disposition = "inline",
}) {
  const command = new GetObjectCommand({
    Bucket: getBucket(),
    Key: key,
    ResponseContentType: contentType,
    ...(cacheControl ? { ResponseCacheControl: cacheControl } : {}),
    ...(fileName
      ? {
          // filename 은 한글을 못 쓰는 브라우저용 대체 이름, filename* 이 진짜 이름
          ResponseContentDisposition: `${disposition}; filename="${asciiFileName(fileName)}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        }
      : {}),
  });
  return getSignedUrl(getClient(), command, {
    expiresIn,
    ...(signingDate ? { signingDate } : {}),
  });
}

/** 없으면 null */
async function headObject(key) {
  try {
    return await getClient().send(new HeadObjectCommand({ Bucket: getBucket(), Key: key }));
  } catch (err) {
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === "NotFound") return null;
    throw err;
  }
}

/** 파일 앞부분만 읽는다 (실제 형식 확인용) */
async function readObjectHead(key, bytes = 64) {
  const res = await getClient().send(
    new GetObjectCommand({ Bucket: getBucket(), Key: key, Range: `bytes=0-${bytes - 1}` }),
  );
  const chunks = [];
  for await (const chunk of res.Body) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function putObject({ key, body, contentType }) {
  return getClient().send(
    new PutObjectCommand({ Bucket: getBucket(), Key: key, Body: body, ContentType: contentType }),
  );
}

async function deleteObject(key) {
  return getClient().send(new DeleteObjectCommand({ Bucket: getBucket(), Key: key }));
}

/** 같은 버킷 안에서 파일 복사 (대형 복사 때 음원도 따로 한 벌) */
async function copyObject(fromKey, toKey) {
  return getClient().send(
    new CopyObjectCommand({
      Bucket: getBucket(),
      Key: toKey,
      CopySource: `${getBucket()}/${fromKey.split("/").map(encodeURIComponent).join("/")}`,
    }),
  );
}

/** 키·버킷 이름이 맞는지 확인 */
async function checkBucket() {
  await getClient().send(new HeadBucketCommand({ Bucket: getBucket() }));
  return true;
}

module.exports = {
  isStorageConfigured,
  getBucket,
  createUploadUrl,
  createDownloadUrl,
  headObject,
  readObjectHead,
  putObject,
  deleteObject,
  copyObject,
  checkBucket,
};
