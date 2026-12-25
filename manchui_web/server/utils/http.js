/** 부른 사람에게 그대로 보여 줄 말이 있는 오류. extra: 답에 함께 실을 값 */
class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** 라우트의 오류를 한곳에서 답한다: HttpError 는 그 말 그대로, 나머지는 기록만 하고 fallback 을 보낸다 */
const handle = (fallback, job) => async (req, res) => {
  try {
    await job(req, res);
  } catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json({ message: error.message, ...error.extra });
    console.error(error);
    res.status(500).json({ message: fallback });
  }
};

module.exports = { HttpError, handle };
