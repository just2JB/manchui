import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { IoShareOutline, IoPersonCircleOutline } from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import Loading from "../../../components/Loading/Loading";
import {
  enterPollAsGuest,
  fetchPoll,
  savePollResponse,
} from "../../../api/pollApi";
import { useInvalidateClubTeams, useInvalidatePolls, useTeamInviteCode } from "../../../queries/useClubQueries";
import GumTabs from "../GumTabs";
import PollGrid from "./PollGrid";
import PollGridNav from "./PollGridNav";
import { usePollGridScroll } from "./usePollGridScroll";
import {
  availabilityToSet,
  buildPollHeatmap,
  formatPollDateShort,
  formatPollHourRange,
  getPollDisplayTitle,
  getPollHours,
  isPollPast,
  loadGuestCredentials,
  setToAvailability,
  sharePollLink,
  storeGuestCredentials,
} from "./pollUtils";
import { toVisibleTeamColor } from "../Team/teamColorPresets";
import ClubSeat from "../helper/ClubSeat";
import { useClubClip } from "../helper/useClubClip";
import {
  formatPracticeTimeShort,
  getUpcomingPractices,
} from "../Team/teamCalendarUtils";
import "../Team/Team.css";
import "./Poll.css";

/** identity: { kind: "user" } | { kind: "guest", name, password } */

const PRACTICE_PREVIEW_COUNT = 6;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function formatPracticeDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return `${m}/${d} (${WEEK[new Date(y, m - 1, d).getDay()]})`;
}

const PollRespond = () => {
  const { pollId, inviteCode } = useParams();
  const nav = useNavigate();
  const modal = useManchuiModal();
  const { user, sessionReady } = useAuth();
  const invalidatePolls = useInvalidatePolls(user?._id);
  const invalidateTeams = useInvalidateClubTeams(user?._id);

  const [poll, setPoll] = useState(null);
  const [viewer, setViewer] = useState({});
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamPractices, setTeamPractices] = useState([]);
  const [showAllPractices, setShowAllPractices] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  /** 불러오기에 실패한 뒤 '다시 시도'를 누른 횟수 */
  const [attempt, setAttempt] = useState(0);

  const [identity, setIdentityState] = useState(null);
  const [mySlots, setMySlots] = useState(() => new Set());
  const [saveState, setSaveState] = useState("idle");
  const [tab, setTab] = useState("mine");
  const [activeSlot, setActiveSlot] = useState(null);
  const [pinnedSlot, setPinnedSlot] = useState(null);

  const [guestName, setGuestName] = useState("");
  const [guestPassword, setGuestPassword] = useState("");
  const [guestSubmitting, setGuestSubmitting] = useState(false);
  const [guestError, setGuestError] = useState("");
  const [showGuestForm, setShowGuestForm] = useState(false);

  const savingRef = useRef(false);
  const pendingRef = useRef(null);
  const joinedNoticeRef = useRef(false);
  /** 신원이 바뀔 때마다 1씩: 바뀌기 전에 떠난 저장의 결과가 새 신원의 화면을 건드리지 않게 */
  const identityGenRef = useRef(0);
  const setIdentity = useCallback((next) => {
    identityGenRef.current += 1;
    // 앞 신원으로 칠해 두고 아직 못 보낸 것은 새 신원으로 보내지 않는다
    pendingRef.current = null;
    setIdentityState(next);
  }, []);
  /** 저장 중에 쌓인 것은 지금 신원으로 보낸다 (끝난 저장의 flushSave 는 앞 신원의 것일 수 있다) */
  const flushSaveRef = useRef(null);
  /** 날짜가 많으면 표만 옆으로 넘긴다 ('내 시간 입력'은 화살표도) */
  const mineScroll = usePollGridScroll();
  const groupScroll = usePollGridScroll();

  const load = useCallback(async () => {
    if (!pollId) return;
    try {
      const data = await fetchPoll(pollId, inviteCode);
      if (!data.poll) {
        setNotFound(true);
        return;
      }
      setPoll(data.poll);
      setViewer(data.viewer);
      setTeamMembers(data.teamMembers);
      setTeamPractices(data.teamPractices);
      return data;
    } catch (error) {
      if (error.response?.status === 404) setNotFound(true);
      else console.error(error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [pollId, inviteCode]);

  useEffect(() => {
    if (!sessionReady) return;
    void (async () => {
      const data = await load();
      if (!data?.poll) return;
      // 로그인 계정으로 이미 응답했다면 바로 이어서 수정
      const mine = data.viewer?.myResponseId
        ? data.poll.responses.find((r) => r._id === data.viewer.myResponseId)
        : null;
      // 팀에서 나간 사람의 응답은 이어서 고칠 수 없다 (새 초대 링크로 들어왔으면 된다)
      if (mine && user && (data.viewer.isMember || data.viewer.canJoin)) {
        setIdentity({ kind: "user" });
        setMySlots(availabilityToSet(mine.availability));
        return;
      }
      const stored = loadGuestCredentials(pollId);
      if (stored) {
        const guest = data.poll.responses.find(
          (r) =>
            r.kind === "guest" &&
            r.name.toLowerCase() === stored.name.toLowerCase(),
        );
        if (guest) {
          setIdentity({ kind: "guest", ...stored });
          setMySlots(availabilityToSet(guest.availability));
        } else {
          storeGuestCredentials(pollId, null);
        }
      }
    })();
  }, [sessionReady, load, pollId, user, attempt, setIdentity]);

  const hours = useMemo(() => getPollHours(poll), [poll]);
  const heatmap = useMemo(() => buildPollHeatmap(poll), [poll]);
  const responseById = useMemo(
    () => new Map((poll?.responses ?? []).map((r) => [r._id, r])),
    [poll],
  );

  const upcomingPractices = useMemo(
    () => getUpcomingPractices(teamPractices, { limit: 0 }),
    [teamPractices],
  );
  const pollDateSet = useMemo(() => new Set(poll?.dates ?? []), [poll]);

  const readOnly = Boolean(poll?.closed) || isPollPast(poll);
  const teamName = poll?.team?.name ?? "";
  const accent = toVisibleTeamColor(poll?.team?.teamColor, "#ff453a");

  /** 계정으로 응답할 수 있는지: 팀원이거나, 받은 링크로 팀에 들어올 수 있을 때 */
  const canUseAccount = Boolean(viewer?.isMember || viewer?.canJoin);
  const teamInvite = useTeamInviteCode(poll?.teamId, { enabled: Boolean(viewer?.isMember) });
  const getInviteCode = viewer?.isMember
    ? teamInvite.getInviteCode
    : () => (viewer?.canJoin ? inviteCode : "");

  const myName =
    identity?.kind === "guest" ? identity.name : (user?.username ?? "나");

  const applyResponse = useCallback((response) => {
    if (!response) return;
    setPoll((prev) => {
      if (!prev) return prev;
      const exists = prev.responses.some((r) => r._id === response._id);
      return {
        ...prev,
        responses: exists
          ? prev.responses.map((r) => (r._id === response._id ? response : r))
          : [...prev.responses, response],
      };
    });
  }, []);

  /** 드래그가 끝날 때마다 저장. 저장 중이면 마지막 상태만 이어서 저장 */
  const flushSave = useCallback(
    async (slots) => {
      if (!poll || !identity) return;
      if (savingRef.current) {
        pendingRef.current = slots;
        return;
      }
      const gen = identityGenRef.current;
      savingRef.current = true;
      setSaveState("saving");
      try {
        const { response, joinedTeam } = await savePollResponse(poll._id, {
          availability: setToAvailability(slots, poll.dates),
          guest:
            identity.kind === "guest"
              ? { name: identity.name, password: identity.password }
              : null,
          inviteCode,
        });
        applyResponse(response);
        invalidatePolls(poll.teamId);
        // 초대 링크로 답하면 팀에도 들어간다
        if (joinedTeam) invalidateTeams();
        if (identity.kind === "user" && response?._id) {
          setViewer((prev) => ({
            ...prev,
            myResponseId: response._id,
            isMember: true,
          }));
        }
        // 그사이 다른 이름으로 바꿨으면 '저장됨' 표시 · 알림은 새 신원 것만
        if (gen !== identityGenRef.current) return;
        setSaveState("saved");
        if (joinedTeam && !joinedNoticeRef.current) {
          joinedNoticeRef.current = true;
          void modal(`${teamName || "팀"}에 자동으로 합류했어요.`);
        }
      } catch (error) {
        // 그사이 다른 이름으로 바꿨으면 앞 신원의 실패는 알리지 않는다
        if (gen !== identityGenRef.current) return;
        // 곡장 · 부곡장이 이 게스트 응답을 지웠거나(투표가 지워졌거나) 지운 뒤 다른 사람이 같은 이름으로
        // 들어왔다(저장해 둔 비밀번호가 안 맞음): 저장할 곳이 없으니 입장 화면으로 돌아가 투표를 다시 받는다
        const replaced = error.response?.data?.code === "GUEST_PASSWORD";
        if (identity.kind === "guest" && (error.response?.status === 404 || replaced)) {
          storeGuestCredentials(pollId, null);
          setIdentity(null);
          setMySlots(new Set());
          setSaveState("idle");
          void load();
          await modal(
            replaced
              ? "이 이름의 게스트 정보가 바뀌었어요. 다시 입장해 주세요."
              : (error.response?.data?.message ?? "게스트 정보를 찾을 수 없습니다."),
          );
          return;
        }
        // 그사이 팀에서 나갔거나 초대 링크가 바뀌었다: 계정으로는 저장할 수 없으니 고르는 화면으로
        if (identity.kind === "user" && error.response?.data?.code === "NOT_MEMBER") {
          setIdentity(null);
          setMySlots(new Set());
          setSaveState("idle");
          void load();
        } else {
          setSaveState("error");
        }
        await modal(error.response?.data?.message ?? "저장에 실패했습니다.");
      } finally {
        savingRef.current = false;
        const pending = pendingRef.current;
        pendingRef.current = null;
        if (pending) void flushSaveRef.current?.(pending);
      }
    },
    [poll, identity, applyResponse, invalidatePolls, invalidateTeams, modal, teamName, pollId, inviteCode, load, setIdentity],
  );
  useLayoutEffect(() => {
    flushSaveRef.current = flushSave;
  });

  const handleCommit = useCallback(
    (next) => {
      setMySlots(next);
      void flushSave(next);
    },
    [flushSave],
  );

  const handleUseAccount = () => {
    const mine =
      (viewer?.myResponseId ? responseById.get(viewer.myResponseId) : null) ??
      (poll?.responses ?? []).find(
        (r) => r.kind === "user" && user?._id && String(r.userId) === String(user._id),
      );
    setIdentity({ kind: "user" });
    setMySlots(mine ? availabilityToSet(mine.availability) : new Set());
    setTab("mine");
  };

  const handleGuestSubmit = async (event) => {
    event.preventDefault();
    if (guestSubmitting) return;
    setGuestError("");
    setGuestSubmitting(true);
    try {
      const creds = { name: guestName.trim(), password: guestPassword };
      const response = await enterPollAsGuest(pollId, creds);
      if (!response) throw new Error("no response");
      applyResponse(response);
      storeGuestCredentials(pollId, { name: response.name, password: creds.password });
      setIdentity({ kind: "guest", name: response.name, password: creds.password });
      setMySlots(availabilityToSet(response.availability));
      setGuestPassword("");
      setTab("mine");
    } catch (error) {
      setGuestError(error.response?.data?.message ?? "입장에 실패했습니다.");
    } finally {
      setGuestSubmitting(false);
    }
  };

  const handleSwitchIdentity = () => {
    if (identity?.kind === "guest") storeGuestCredentials(pollId, null);
    setShowGuestForm(identity?.kind === "user");
    setIdentity(null);
    setMySlots(new Set());
    setSaveState("idle");
  };

  const handleSlotFocus = useCallback((slot, opts) => {
    if (opts?.fromHover) {
      setActiveSlot(slot);
      return;
    }
    setPinnedSlot((prev) =>
      prev && slot && prev.dateKey === slot.dateKey && prev.hour === slot.hour
        ? null
        : slot,
    );
  }, []);

  // 손가락으로는 꾹 눌러야 칠해진다. 마우스는 바로 끌면 되고, 칠해 본 사람은 안다 (다 지운 것은 처음이 아니다)
  const [painted, setPainted] = useState(false);
  if (!painted && mySlots.size > 0) setPainted(true);
  const paints = identity != null && !readOnly && tab === "mine" && !painted;
  useClubClip("paint", paints && window.matchMedia("(pointer: coarse)").matches);

  if (loading || !sessionReady) {
    return (
      <div className="pollPage" data-spot-wait>
        <Loading overlay={false} />
      </div>
    );
  }

  // 없는 링크(404)가 아니라 서버 오류 · 연결 끊김으로 못 받은 경우
  if (!poll && !notFound) {
    return (
      <div className="pollPage">
        <div className="pollCard pollCard--empty" role="alert">
          <p className="pollCard__title">일정 종합을 불러오지 못했어요</p>
          <button
            type="button"
            className="pollBtn pollBtn--ghost"
            onClick={() => {
              setLoading(true);
              setAttempt((count) => count + 1);
            }}
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  if (notFound || !poll) {
    return (
      <div className="pollPage">
        <div className="pollCard pollCard--empty">
          <p className="pollCard__title">일정 종합을 찾을 수 없어요</p>
          <p className="pollCard__muted">링크가 잘못되었거나 일정 종합이 삭제되었습니다.</p>
          <Link className="pollBtn pollBtn--ghost" to="/club">
            만취 어시스턴트로
          </Link>
        </div>
      </div>
    );
  }

  const shownSlot = activeSlot ?? pinnedSlot;
  const shownIds = shownSlot
    ? (heatmap.slots.get(`${shownSlot.dateKey}|${shownSlot.hour}`) ?? [])
    : [];
  const shownAvailable = shownIds.map((id) => responseById.get(id)).filter(Boolean);
  const shownSet = new Set(shownIds);
  const shownUnavailable = heatmap.respondents.filter((r) => !shownSet.has(r._id));

  const loginFrom = encodeURIComponent(`/club/poll/${poll._id}${inviteCode ? `/${inviteCode}` : ""}`);
  const canEdit = Boolean(identity) && !readOnly;

  const groupPanel = (
    <section className="pollPanel" aria-label="모두의 가능 시간">
      {/* 모바일에서 탭이 있으면 탭이 제목 역할 → 제목 숨김(CSS). PC·마감(탭 없음)에선 보임 */}
      <div className={`pollPanel__head${readOnly ? "" : " pollPanel__head--tabbed"}`}>
        <h2 className="pollPanel__title">모두의 가능 시간</h2>
        <span className="pollPanel__meta">{heatmap.total}명 응답</span>
      </div>
      <div
        ref={groupScroll.ref}
        data-spot="poll-table"
        className="pollGridScroll pollGridScroll--paged"
        data-more-right={groupScroll.edges.right ? "" : undefined}
      >
        <PollGrid
          dates={poll.dates}
          hours={hours}
          mode="view"
          heatmap={heatmap}
          activeSlot={shownSlot}
          onSlotFocus={handleSlotFocus}
          ariaLabel="모두의 가능 시간"
        />
      </div>
      <div className="pollWho" aria-live="polite">
        {shownSlot ? (
          <>
            <p className="pollWho__slot">
              {formatPollDateShort(shownSlot.dateKey)}{" "}
              {formatPollHourRange(shownSlot.hour, shownSlot.hour + 1)}
            </p>
            <div className="pollWho__cols">
              <div>
                <p className="pollWho__label">
                  가능 {shownAvailable.length}
                </p>
                <ul className="pollWho__list">
                  {shownAvailable.map((r) => (
                    <li key={r._id} className="pollChip pollChip--ok">
                      {r.name}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="pollWho__label">
                  불가 {shownUnavailable.length}
                </p>
                <ul className="pollWho__list">
                  {shownUnavailable.map((r) => (
                    <li key={r._id} className="pollChip pollChip--no">
                      {r.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );

  const minePanel = (
    <section className="pollPanel" aria-label={`${myName}님의 가능 시간`}>
      <div className="pollPanel__head pollPanel__head--mine">
        <h2 className="pollPanel__title pollPanel__title--tabbed">{myName}님의 가능 시간</h2>
        {/* 터치 화면에서만 보임: 바로 끌면 표가 넘어가고, 길게 누른 뒤 끌어야 칠한다 */}
        <p className="pollPanel__gesture">길게 눌러 끌어서 칠해요</p>
        <div className="pollPanel__tools">
          <span
            className={`pollSave pollSave--${saveState}`}
            role="status"
            aria-live="polite"
          >
            {saveState === "saving"
              ? "저장 중…"
              : saveState === "saved"
                ? "저장됨"
                : saveState === "error"
                  ? "저장 실패"
                  : "자동 저장"}
          </span>
          <PollGridNav edges={mineScroll.edges} onStep={mineScroll.step} />
        </div>
      </div>
      <div
        ref={mineScroll.ref}
        className="pollGridScroll pollGridScroll--paged"
        data-spot="poll-mine"
        data-more-right={mineScroll.edges.right ? "" : undefined}
      >
        <PollGrid
          dates={poll.dates}
          hours={hours}
          mode="edit"
          selected={mySlots}
          onCommit={handleCommit}
          disabled={!canEdit}
          ariaLabel="내 가능 시간"
        />
      </div>
      <div className="pollPanel__foot">
        <button
          type="button"
          className="pollBtn pollBtn--text"
          onClick={handleSwitchIdentity}
        >
          {identity?.kind === "guest" ? "다른 이름으로 입장" : "게스트로 응답하기"}
        </button>
        {mySlots.size > 0 ? (
          <button
            type="button"
            className="pollBtn pollBtn--text"
            onClick={() => handleCommit(new Set())}
          >
            모두 지우기
          </button>
        ) : null}
      </div>
    </section>
  );

  const identityPanel = (
    <section className="pollPanel pollIdentity" aria-label="누구로 응답할까요?">
      <h2 className="pollPanel__title pollPanel__title--tabbed">누구로 응답할까요?</h2>
      {user && canUseAccount && !showGuestForm ? (
        <>
          <button
            type="button"
            className="pollBtn pollBtn--primary pollBtn--block"
            data-spot="poll-me"
            onClick={handleUseAccount}
          >
            <IoPersonCircleOutline aria-hidden />
            {user.username}님으로 응답하기
          </button>
          {!viewer?.isMember ? (
            <p className="pollPanel__hint">
              응답하면 <strong>{teamName}</strong> 팀에 자동으로 합류해요.
            </p>
          ) : null}
          <button
            type="button"
            className="pollBtn pollBtn--text"
            onClick={() => setShowGuestForm(true)}
          >
            계정 없이 이름으로 응답하기
          </button>
        </>
      ) : (
        <>
          {!user ? (
            <>
              <button
                type="button"
                className="pollBtn pollBtn--primary pollBtn--block"
                onClick={() => nav(`/club/login?from=${loginFrom}`)}
              >
                만취 계정으로 로그인
              </button>
              {viewer?.canJoin ? (
                <p className="pollPanel__hint">
                  계정으로 응답하면 {teamName} 팀에 자동으로 합류해요.
                </p>
              ) : null}
              <div className="pollDivider">
                <span>또는 게스트로</span>
              </div>
            </>
          ) : canUseAccount ? null : (
            <p className="pollPanel__hint">
              {user.username}님은 <strong>{teamName}</strong> 팀원이 아니라서 게스트로만 응답할 수 있어요.
            </p>
          )}
          <form className="pollGuestForm" onSubmit={handleGuestSubmit}>
            <label className="pollField">
              <span className="pollField__label">이름</span>
              <input
                className="pollField__input"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                maxLength={20}
                autoComplete="nickname"
                placeholder="예: 김만취"
                required
              />
            </label>
            <label className="pollField">
              <span className="pollField__label">비밀번호</span>
              <input
                className="pollField__input"
                type="password"
                value={guestPassword}
                onChange={(e) => setGuestPassword(e.target.value)}
                minLength={4}
                maxLength={64}
                autoComplete="off"
                placeholder="4자 이상"
                required
              />
            </label>
            {guestError ? <p className="pollError">{guestError}</p> : null}
            <button
              type="submit"
              className="pollBtn pollBtn--secondary pollBtn--block"
              disabled={guestSubmitting || !guestName.trim() || guestPassword.length < 4}
            >
              {guestSubmitting ? "확인 중…" : "입장하기"}
            </button>
          </form>
          {user && canUseAccount ? (
            <button
              type="button"
              className="pollBtn pollBtn--text"
              onClick={() => setShowGuestForm(false)}
            >
              ← {user.username}님으로 응답하기
            </button>
          ) : null}
        </>
      )}
    </section>
  );

  const leftPanel = readOnly ? null : identity ? minePanel : identityPanel;

  return (
    <div className="pollPage" style={{ "--team-accent": accent }}>
      {user ? (
        <div className="clSeatRow">
          {viewer?.isMember ? (
            <button
              type="button"
              className="teamPage__back"
              data-spot="team-back"
              onClick={() => nav(`/club/team/${poll.teamId}`)}
            >
              ← {teamName}
            </button>
          ) : null}
          <ClubSeat className="clSeat--row" />
        </div>
      ) : null}

      {/* 머리: 팀 이름만 (+ 마감 표시) · 링크 공유 */}
      <header className="pollHero pollHero--nameOnly">
        <h1 className="pollHero__title">
          {teamName || getPollDisplayTitle(poll)}
          {readOnly ? <span className="pollTag">마감</span> : null}
        </h1>
        <button
          type="button"
          className="pollBtn pollBtn--ghost pollHero__share"
          data-spot="poll-share"
          onClick={() => void sharePollLink(poll, teamName, getInviteCode, modal)}
        >
          <IoShareOutline aria-hidden /> 링크 공유
        </button>
      </header>

      {leftPanel ? (
        <GumTabs className="pollTabs" role="tablist" aria-label="보기 전환" active={tab === "mine" ? 0 : 1}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "mine"}
            className={`pollTabs__tab${tab === "mine" ? " pollTabs__tab--on" : ""}`}
            data-spot={tab === "mine" ? undefined : "poll-mine-tab"}
            onClick={() => setTab("mine")}
          >
            {identity ? "내 시간 입력" : "응답하기"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "group"}
            className={`pollTabs__tab${tab === "group" ? " pollTabs__tab--on" : ""}`}
            data-spot={tab === "group" ? undefined : "poll-table"}
            onClick={() => setTab("group")}
          >
            모두의 시간 · {heatmap.total}
          </button>
        </GumTabs>
      ) : null}

      <div className={`pollColumns pollColumns--${leftPanel ? tab : "group"}`} data-spot-form>
        {leftPanel ? <div className="pollColumns__mine">{leftPanel}</div> : null}
        <div className="pollColumns__group">{groupPanel}</div>
      </div>

      {/* 이 팀에 이미 잡힌 연습 전체 (어느 일정 요청에서 잡혔든) */}
      <section className="pollPractices" aria-labelledby="poll-practices-title">
        <div className="pollPractices__head">
          <h2 id="poll-practices-title" className="pollPractices__title">
            {teamName ? `${teamName} 연습 일정` : "팀 연습 일정"}
          </h2>
          <span className="pollPractices__meta">
            {upcomingPractices.length > 0 ? `앞으로 ${upcomingPractices.length}개` : ""}
          </span>
        </div>
        {upcomingPractices.length === 0 ? (
          <p className="pollPractices__empty">아직 잡힌 연습이 없어요.</p>
        ) : (
          <>
            <ul className="pollPractices__list">
              {(showAllPractices
                ? upcomingPractices
                : upcomingPractices.slice(0, PRACTICE_PREVIEW_COUNT)
              ).map((practice) => {
                const place = String(practice.place ?? "").trim();
                const inPoll = pollDateSet.has(practice.dateKey);
                return (
                  <li
                    key={practice._id}
                    className={`pollPractices__item${inPoll ? " pollPractices__item--inPoll" : ""}`}
                  >
                    <span className="pollPractices__date">
                      {formatPracticeDate(practice.dateKey)}
                    </span>
                    <span className="pollPractices__time">
                      {formatPracticeTimeShort(practice.time)}
                    </span>
                    <span className="pollPractices__place">
                      {place && place !== "미확정" ? place : "장소 미정"}
                    </span>
                  </li>
                );
              })}
            </ul>
            {upcomingPractices.length > PRACTICE_PREVIEW_COUNT ? (
              <button
                type="button"
                className="pollPractices__more"
                onClick={() => setShowAllPractices((prev) => !prev)}
                aria-expanded={showAllPractices}
              >
                {showAllPractices
                  ? "접기"
                  : `${upcomingPractices.length - PRACTICE_PREVIEW_COUNT}개 더 보기`}
              </button>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
};

export default PollRespond;
