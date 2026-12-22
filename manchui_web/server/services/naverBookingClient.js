const { NaverBookingError, buildBookingUrl, parseBizItems, parseSchedule } = require("../utils/naverBooking");

/**
 * 네이버 예약 조회. 임원진이 "빈 방 찾기"를 누를 때만 부르고, 예약은 하지 않는다.
 * 부담을 주지 않도록 한 번에 두 개씩만 묻고, 같은 방 · 날짜는 3분 동안 다시 묻지 않는다.
 * 막히면(403 · 429) 10분 동안 아예 묻지 않는다. 막힌 것을 피해 가는 시도는 하지 않는다.
 */
const ENDPOINT = "https://m.booking.naver.com/graphql";
const TIMEOUT_MS = 8000;
const CACHE_MS = 3 * 60 * 1000;
const COOLDOWN_MS = 10 * 60 * 1000;
const MAX_PARALLEL = 2;
const MAX_CACHE = 500;
const BLOCKED_MESSAGE = "네이버가 조회를 막았습니다. 10분 뒤 다시 시도해 주세요.";

const BIZ_ITEMS_QUERY = `query bizItems($input: BizItemsParams) {
  bizItems(input: $input) { bizItemId name isClosedBooking }
}`;
const SCHEDULE_QUERY = `query schedule($scheduleParams: ScheduleParams) {
  schedule(input: $scheduleParams) {
    bizItemSchedule {
      hourly { unitStartTime unitBookingCount unitStock isUnitSaleDay isUnitBusinessDay }
    }
  }
}`;

function createNaverBookingClient({ fetchImpl = (...args) => fetch(...args), now = Date.now } = {}) {
  const cache = new Map();
  const waiting = [];
  let running = 0;
  let blockedUntil = 0;

  async function takeTurn(job) {
    if (running >= MAX_PARALLEL) await new Promise((resolve) => waiting.push(resolve));
    else running += 1;
    try {
      return await job();
    } finally {
      // 기다리는 요청이 있으면 자리를 그대로 넘긴다
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  }

  async function post(operationName, query, variables, referer) {
    if (now() < blockedUntil) {
      throw new NaverBookingError("blocked", BLOCKED_MESSAGE);
    }
    let response;
    try {
      response = await fetchImpl(`${ENDPOINT}?opName=${operationName}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Referer: referer, "User-Agent": "manchui-room-finder/1.0" },
        body: JSON.stringify({ operationName, variables, query }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new NaverBookingError("network", "네이버 예약에 연결하지 못했습니다.");
    }
    if (response.status === 403 || response.status === 429) {
      blockedUntil = now() + COOLDOWN_MS;
      throw new NaverBookingError("blocked", BLOCKED_MESSAGE);
    }
    if (!response.ok) {
      throw new NaverBookingError("network", `네이버 예약이 응답하지 않습니다. (${response.status})`);
    }
    return response.json().catch((error) => {
      // 본문을 받다가 끊긴 것과 JSON 이 아닌 것을 구분한다
      if (error instanceof SyntaxError) throw new NaverBookingError("format", "네이버 응답 형식이 바뀌었습니다.");
      throw new NaverBookingError("network", "네이버 예약에 연결하지 못했습니다.");
    });
  }

  /** 같은 조회는 한 번만 보내고 잠시 저장해 둔다. 실패는 저장하지 않는다 */
  function cached(key, load) {
    const hit = cache.get(key);
    if (hit && now() - hit.at < CACHE_MS) return hit.promise;
    const promise = takeTurn(load);
    cache.delete(key);
    cache.set(key, { at: now(), promise });
    promise.catch(() => cache.get(key)?.promise === promise && cache.delete(key));
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    return promise;
  }

  return {
    /** 방 목록. 설정 화면에서 직접 누를 때만 부르므로 저장해 두지 않는다 */
    async fetchRooms(studio) {
      const payload = await takeTurn(() =>
        post(
          "bizItems",
          BIZ_ITEMS_QUERY,
          { input: { businessId: studio.businessId, lang: "ko", projections: "RESOURCE" } },
          buildBookingUrl(studio),
        ),
      );
      return parseBizItems(payload);
    },

    /** 방 하나의 하루 시간표 */
    fetchSchedule(studio, bizItemId, date) {
      return cached(`${studio.businessTypeId}:${studio.businessId}:${bizItemId}:${date}`, async () => {
        const payload = await post(
          "schedule",
          SCHEDULE_QUERY,
          {
            scheduleParams: {
              businessTypeId: studio.businessTypeId,
              businessId: studio.businessId,
              bizItemId,
              startDateTime: `${date}T00:00:00`,
              endDateTime: `${date}T23:59:59`,
              fixedTime: true,
              includesHolidaySchedules: true,
            },
          },
          buildBookingUrl(studio, bizItemId),
        );
        return parseSchedule(payload, date);
      });
    },
  };
}

module.exports = { createNaverBookingClient, naverBooking: createNaverBookingClient() };
