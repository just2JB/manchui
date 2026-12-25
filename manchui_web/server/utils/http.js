const mongoose = require("mongoose");

/** 부른 사람에게 그대로 보여 줄 말이 있는 오류. extra: 답에 함께 실을 값 */
class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const INVALID_INPUT = "입력한 값을 확인해 주세요.";
const CONFLICT = "다른 곳에서 먼저 바뀌었어요. 새로 고친 뒤 다시 시도해 주세요.";
/** 중복 키: 가입처럼 먼저 확인한 사이 같은 값이 저장된 경우 */
const DUPLICATE = "이미 같은 값으로 저장된 것이 있어요. 새로 고친 뒤 다시 확인해 주세요.";

const { CastError, DocumentNotFoundError, ValidationError, VersionError } = mongoose.Error;

/**
 * 보낸 쪽이 고칠 수 있는 오류를 답으로 바꾼다. 서버 쪽 문제면 null.
 *   검증 · 형 변환 실패 → 400. 칸 이름은 서버 안쪽 이름이라 보내지 않는다
 *   동시 저장 충돌(버전이 다름 · 그새 지워짐) · 중복 키(11000) → 409
 */
function errorReply(error) {
  if (error instanceof HttpError) {
    return { status: error.status, body: { message: error.message, ...error.extra } };
  }
  if (error instanceof ValidationError || error instanceof CastError) {
    return { status: 400, body: { message: INVALID_INPUT } };
  }
  if (error instanceof VersionError || error instanceof DocumentNotFoundError) {
    return { status: 409, body: { message: CONFLICT } };
  }
  if (error?.code === 11000) return { status: 409, body: { message: DUPLICATE } };
  return null;
}

/** 기록에 남길 칸 이름. 넣은 값은 개인 정보일 수 있어 남기지 않는다 */
function fieldsOf(error) {
  if (error instanceof ValidationError) return Object.keys(error.errors ?? {});
  if (error instanceof CastError) return [error.path];
  if (error instanceof VersionError) return error.modifiedPaths ?? [];
  if (error?.code === 11000) return Object.keys(error.keyPattern ?? {});
  return [];
}

/** 라우트의 catch 에서 쓴다: 아는 오류는 그 답을, 모르는 오류는 기록하고 fallback 을 500 으로 */
function sendError(res, error, fallback) {
  const reply = errorReply(error);
  if (!reply) {
    console.error(error);
    return res.status(500).json({ message: fallback });
  }
  // 예전에는 500 으로 기록되던 것: 서버 코드 탓일 수도 있어 한 줄은 남긴다 (? 뒤는 토큰이 실릴 수 있어 뺀다)
  if (!(error instanceof HttpError)) {
    const where = res.req ? ` ${res.req.method} ${String(res.req.originalUrl ?? "").split("?")[0]}` : "";
    console.warn(`${reply.status} ${error.name}${where}: ${fieldsOf(error).join(",")}`);
  }
  return res.status(reply.status).json(reply.body);
}

/** 라우트의 오류를 한곳에서 답한다 (sendError) */
const handle = (fallback, job) => async (req, res) => {
  try {
    await job(req, res);
  } catch (error) {
    sendError(res, error, fallback);
  }
};

module.exports = { HttpError, errorReply, handle, sendError };
