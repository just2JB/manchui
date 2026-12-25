import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { IoAddCircleOutline, IoChevronForward } from "react-icons/io5";
import apiClient, { serverUrl } from "../../api/apiClient";
import { useAuth } from "../../context/AuthContext";
import { fetchAllReservations } from "../../queries/clubFetchers";
import { formatPracticeTimeShort, normalizeDateKey } from "../ClubRoom/Team/teamCalendarUtils";
import { toVisibleTeamColor } from "../ClubRoom/Team/teamColorPresets";
import { isUnsetPlace, upcomingPracticesQuery } from "./adminPractices";
import { ArchiveAround } from "./ArchiveFlow.jsx";
import { categoryOf, generationKey, groupOf } from "./archiveCatalogData.js";
import { todayKey } from "./archiveFlow.js";
import { archiveRecordHref } from "./archiveNavigation.js";
import "./AdminHome.css";

const pad = (n) => String(n).padStart(2, "0");
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** 홈 요약: 각 요청은 따로 실패해도 나머지는 보이게 */
const useHomeSummary = (userId) => {
  const [summary, setSummary] = useState(null);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!serverUrl) return undefined;
    let alive = true;
    const pick = (r, fn) => (r.status === "fulfilled" ? fn(r.value) : null);
    const today = dateKey(new Date());
    Promise.allSettled([
      apiClient.get("/api/join/config"),
      userId ? apiClient.get(`/api/join/${userId}`, { withCredentials: true }) : Promise.reject(),
      fetchAllReservations(),
      // 연습실 배정 화면과 같은 '오늘부터' 목록 (함께 받아 둔다)
      queryClient.fetchQuery(upcomingPracticesQuery(today)),
      apiClient.get("/api/auth/admin/members"),
    ]).then(([config, join, reservations, practicesRes, members]) => {
      if (!alive) return;
      const cfg = pick(config, (r) => r.data);
      const gen = Number(cfg?.currentGeneration) || 1;
      const joinList = pick(join, (r) => (Array.isArray(r.data?.joinData) ? r.data.joinData : []));
      const thisGen = joinList?.filter(
        (d) => d.generation === gen || (d.generation == null && gen === 1),
      );
      const resList = pick(reservations, (r) => r);
      const memberList = pick(members, (r) => (Array.isArray(r.data?.members) ? r.data.members : []));
      // 앞으로의 연습: 연습실을 배정하기로 고른 팀만 (메뉴 숫자 · 배정 목록과 같게)
      const practiceData = pick(practicesRes, (r) => r);
      const targetIds = Array.isArray(practiceData?.pinnedTeamIds) ? practiceData.pinnedTeamIds : [];
      const upcoming = (Array.isArray(practiceData?.practices) ? practiceData.practices : [])
        .map((p) => ({ ...p, dateKey: normalizeDateKey(p.date) }))
        // 지운 팀의 연습은 기록으로만 남아 있다 (팀 관리 배지 · 배정 목록과 같게 뺀다)
        .filter((p) => p.dateKey && p.dateKey >= today && !p.teamDeleted && targetIds.includes(p.teamId))
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || String(a.time).localeCompare(String(b.time)));
      const targetTeams = targetIds
        .filter((id) => !practiceData?.teams || practiceData.teams.some((t) => t._id === id))
        .map((id) => {
        const list = upcoming.filter((p) => p.teamId === id);
        const team = (practiceData?.teams ?? []).find((t) => t._id === id);
        return {
          id,
          name: team?.name ?? list[0]?.teamName ?? "팀",
          color: toVisibleTeamColor(team?.teamColor ?? list[0]?.teamColor),
          unset: list.filter((p) => isUnsetPlace(p.place)).length,
          total: list.length,
          next: list[0] ?? null,
        };
      });
      setSummary({
        formOpen: cfg ? Boolean(cfg.formOpen) : null,
        generation: gen,
        joinTotal: thisGen?.length ?? null,
        joinNew: thisGen?.filter((d) => (d.status || "신청") === "신청").length ?? null,
        todayRes: resList?.filter((r) => r.date === today) ?? null,
        upcomingRes: resList?.filter((r) => r.date >= today).length ?? null,
        unsetPractices: practiceData ? upcoming.filter((p) => isUnsetPlace(p.place)).length : null,
        upcomingPractices: practiceData ? upcoming.length : null,
        targetTeams: practiceData ? targetTeams : null,
        members: memberList?.length ?? null,
        execs: memberList?.filter((m) => m.position === "임원진").length ?? null,
      });
    });
    return () => {
      alive = false;
    };
  }, [userId, queryClient]);
  return summary;
};

/** 작년 이맘때 칸: 항목 날짜가 있는 아카이브 전체 (실패하면 빈 목록) */
const useArchiveEvents = () => {
  const [events, setEvents] = useState(null);
  useEffect(() => {
    if (!serverUrl) return undefined;
    let alive = true;
    apiClient
      .get("/api/archive/graph")
      .then((res) => alive && setEvents(Array.isArray(res.data?.events) ? res.data.events : []))
      .catch(() => alive && setEvents([]));
    return () => {
      alive = false;
    };
  }, []);
  return events;
};

/** accent: 반전, alert: 숫자를 빨갛게 */
const Stat = ({ to, label, value, sub, accent, alert }) => (
  <Link
    to={to}
    className={`adminHome__stat${accent ? " adminHome__stat--accent" : ""}${alert ? " adminHome__stat--alert" : ""}`}
  >
    <span className="adminHome__statLabel">{label}</span>
    <span className="adminHome__statValue">{value ?? "—"}</span>
    {sub ? <span className="adminHome__statSub">{sub}</span> : null}
  </Link>
);

const AdminHome = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const s = useHomeSummary(user?._id);
  const archive = useArchiveEvents();
  const openArchive = (event, noticeId) =>
    navigate(
      archiveRecordHref({
        category: categoryOf(event),
        group: groupOf(event),
        generation: generationKey(event),
        record: String(event._id),
        notice: noticeId ? String(noticeId) : undefined,
      }),
    );
  const now = new Date();
  const todayLabel = now.toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });
  const todayRes = s?.todayRes ?? null;

  return (
    <div className="adminHome">
      <header className="adminHome__head">
        <p className="adminHome__date">{todayLabel}</p>
        <h1 className="admin-page-heading adminHome__title">
          {user?.username ? `${user.username}님, 안녕하세요` : "관리자 홈"}
        </h1>
      </header>

      {/* 한눈에: 숫자 카드 (누르면 해당 화면) */}
      <section className="adminHome__stats" aria-label="요약">
        <Stat
          to="/admin/join"
          label="가입 신청"
          value={s?.joinNew != null ? `${s.joinNew}건` : null}
          sub={
            s
              ? `${s.formOpen ? `${s.generation}기 모집 중` : "모집 닫힘"}${s.joinTotal != null ? ` · 전체 ${s.joinTotal}명` : ""}`
              : "불러오는 중…"
          }
          accent={Boolean(s?.joinNew)}
        />
        <Stat
          to="/admin/reservation"
          label="오늘 동방 예약"
          value={todayRes ? `${todayRes.length}건` : null}
          sub={s?.upcomingRes != null ? `오늘 포함 예정 ${s.upcomingRes}건` : s ? null : "불러오는 중…"}
        />
        <Stat
          to="/admin/practice-place"
          label="연습실 미정"
          value={s?.unsetPractices != null ? `${s.unsetPractices}개` : null}
          sub={s?.upcomingPractices != null ? `다가오는 연습 ${s.upcomingPractices}개` : s ? null : "불러오는 중…"}
          alert={Boolean(s?.unsetPractices)}
        />
        <Stat
          to="/admin/member"
          label="부원"
          value={s?.members != null ? `${s.members}명` : null}
          sub={s?.execs != null ? `임원진 ${s.execs}명` : s ? null : "불러오는 중…"}
        />
      </section>

      <div className="adminHome__grid">
        {/* 왼쪽: 오늘 할 일 (연습실 배정 팀 · 오늘 동방 예약) / 오른쪽: 작년 이맘때 (아카이브) */}
        <div className="adminHome__col">
        {/* 연습실 배정 팀: 장소 미정 연습 개수 · 다음 연습 */}
        <section className="adminHome__panel" aria-labelledby="admin-home-targets">
          <div className="adminHome__panelHead">
            <h2 id="admin-home-targets" className="adminHome__panelTitle">
              연습실 배정 팀
            </h2>
            <Link to="/admin/practice-place" className="adminHome__more">
              연습실 예약 <IoChevronForward aria-hidden />
            </Link>
          </div>
          {!s ? (
            <p className="adminHome__empty">불러오는 중…</p>
          ) : !s.targetTeams || s.targetTeams.length === 0 ? (
            <p className="adminHome__empty">
              팀 관리에서 <IoAddCircleOutline aria-hidden /> 배정을 눌러 연습실을 배정할 팀을 골라 주세요.
            </p>
          ) : (
            <ul className="adminHome__targetList">
              {s.targetTeams.map((team) => {
                const next = team.next;
                const nextLabel = next
                  ? (() => {
                      const [, m, d] = next.dateKey.split("-").map(Number);
                      const week = WEEK[new Date(next.dateKey + "T00:00").getDay()];
                      return `${m}/${d}(${week}) ${formatPracticeTimeShort(next.time)}`;
                    })()
                  : "잡힌 연습 없음";
                return (
                  <li key={team.id}>
                    <Link to="/admin/practice-place" className="adminHome__targetItem" style={{ "--team": team.color }}>
                      <i aria-hidden />
                      <span className="adminHome__targetText">
                        <strong>{team.name}</strong>
                        <small>다음 {nextLabel}</small>
                      </span>
                      <span className="adminHome__targetCount" data-zero={team.unset === 0 || undefined}>
                        {team.unset > 0 ? `미정 ${team.unset}` : "모두 배정"}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 오늘 동방 예약 */}
        <section className="adminHome__panel" aria-labelledby="admin-home-today">
          <div className="adminHome__panelHead">
            <h2 id="admin-home-today" className="adminHome__panelTitle">
              오늘 동방 예약
            </h2>
            <Link to="/admin/reservation" className="adminHome__more">
              동방 예약 <IoChevronForward aria-hidden />
            </Link>
          </div>
          {!s ? (
            <p className="adminHome__empty">불러오는 중…</p>
          ) : !todayRes || todayRes.length === 0 ? (
            <p className="adminHome__empty">오늘 예약이 없어요.</p>
          ) : (
            <ul className="adminHome__resList">
              {[...todayRes]
                .sort((a, b) => Math.min(...a.time) - Math.min(...b.time))
                .map((r) => {
                  const hours = [...(r.time ?? [])].sort((a, b) => a - b);
                  const start = hours[0];
                  const end = hours[hours.length - 1] + 1;
                  return (
                    <li key={r._id} className="adminHome__resItem">
                      <span className="adminHome__resTime">
                        {pad(start)}:00 – {pad(end)}:00
                      </span>
                      <span className="adminHome__resTeam">{r.teamName || "—"}</span>
                      {r.headcount ? (
                        <span className="adminHome__resCount">{r.headcount}명</span>
                      ) : null}
                    </li>
                  );
                })}
            </ul>
          )}
        </section>
        </div>

        <div className="adminHome__col">
          {archive === null ? (
            <section className="adminHome__panel" aria-label="작년 이맘때">
              <div className="adminHome__panelHead">
                <h2 className="adminHome__panelTitle">작년 이맘때</h2>
              </div>
              <p className="adminHome__empty">불러오는 중…</p>
            </section>
          ) : (
            <ArchiveAround
              events={archive}
              today={todayKey()}
              onOpen={openArchive}
              className="adminHome__panel archiveAround--home"
              emptyText="작년 이맘때 남긴 기록이 없어요."
              headerExtra={
                <Link to="/admin/archive" className="adminHome__more">
                  아카이브 <IoChevronForward aria-hidden />
                </Link>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminHome;
