const { RoomSourceError } = require("../utils/roomSourceError");
const { parsePosts, readRoomDay } = require("../utils/kakaoSchedule");

/**
 * 카카오톡 채널의 공개 소식 읽기. 누가 "빈 방 찾기"를 누를 때만 부른다.
 * 채널마다 한 번 받으면 3분 동안 다시 묻지 않고, 막히면(403 · 429) 10분 동안 아예 묻지 않는다.
 */
const TIMEOUT_MS = 8000;
const CACHE_MS = 3 * 60 * 1000;
const COOLDOWN_MS = 10 * 60 * 1000;
const MAX_CACHE = 50;
const BLOCKED_MESSAGE = "카카오톡 채널이 조회를 막았습니다. 10분 뒤 다시 시도해 주세요.";

function createKakaoChannelClient({ fetchImpl = (...args) => fetch(...args), now = Date.now } = {}) {
  const cache = new Map();
  let blockedUntil = 0;

  async function load(channelId) {
    if (now() < blockedUntil) throw new RoomSourceError("blocked", BLOCKED_MESSAGE);
    let response;
    try {
      response = await fetchImpl(
        `https://pf.kakao.com/rocket-web/web/v2/profiles/${encodeURIComponent(channelId)}/posts?includePinnedPost=true`,
        { headers: { "User-Agent": "manchui-room-finder/1.0" }, signal: AbortSignal.timeout(TIMEOUT_MS) },
      );
    } catch {
      throw new RoomSourceError("network", "카카오톡 채널에 연결하지 못했습니다.");
    }
    if (response.status === 403 || response.status === 429) {
      blockedUntil = now() + COOLDOWN_MS;
      throw new RoomSourceError("blocked", BLOCKED_MESSAGE);
    }
    if (!response.ok) {
      throw new RoomSourceError("network", `카카오톡 채널이 응답하지 않습니다. (${response.status})`);
    }
    const payload = await response.json().catch((error) => {
      if (error instanceof SyntaxError) return null; // 형식 오류로 처리
      throw new RoomSourceError("network", "카카오톡 채널에 연결하지 못했습니다.");
    });
    return parsePosts(payload);
  }

  function fetchPosts(channelId) {
    const hit = cache.get(channelId);
    if (hit && now() - hit.at < CACHE_MS) return hit.promise;
    const promise = load(channelId);
    cache.delete(channelId);
    cache.set(channelId, { at: now(), promise });
    // 실패는 저장하지 않는다
    promise.catch(() => cache.get(channelId)?.promise === promise && cache.delete(channelId));
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    return promise;
  }

  return {
    /** 방 하나의 하루 시간표 → { slots, updatedAt, unsureUntil }. otherRooms: 같은 연습실의 방 이름들 */
    async fetchSchedule(channelId, roomName, date, otherRooms) {
      return readRoomDay(await fetchPosts(channelId), roomName, date, otherRooms);
    },
  };
}

module.exports = { createKakaoChannelClient, kakaoChannel: createKakaoChannelClient() };
