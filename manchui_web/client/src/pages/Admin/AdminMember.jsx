import React, { useCallback, useEffect, useMemo, useState } from "react";
import apiClient, { serverUrl } from "../../api/apiClient";
import { useAuth } from "../../context/AuthContext";
import "./adminList.css";
import "./AdminMember.css";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import AdminPanel, { PanelRows } from "./AdminPanel";
import { useAdminToast } from "./useAdminToast";



const positionLabel = (p) => {
  if (p === "임원진") return "임원진";
  if (p === "댄서") return "일반(댄서)";
  return p || "—";
};

/** 서버 joinedAt/createdAt 또는 ObjectId 기준 시각 */
const memberJoinedDate = (m) => {
  const raw = m.joinedAt || m.createdAt;
  if (raw) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const id = m._id;
  if (id != null && String(id).length === 24) {
    const sec = parseInt(String(id).slice(0, 8), 16);
    if (!Number.isNaN(sec)) return new Date(sec * 1000);
  }
  return null;
};

const formatDateTimeKo = (d) =>
  d
    ? d.toLocaleString("ko-KR", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

/** 이름·아이디·이메일·직책·표시용 직책 라벨에서 부분 검색 */
const memberMatchesQuery = (m, rawQ) => {
  const q = rawQ.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    m.username,
    m.Identification,
    m.email,
    m.position,
    positionLabel(m.position),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
};

const AdminMember = () => {
  const { user: adminUser } = useAuth();
  const manchuiModal = useManchuiModal();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [detailMember, setDetailMember] = useState(null);
  /** all | exec | member */
  const [roleFilter, setRoleFilter] = useState("all");

  const filteredMembers = useMemo(() => {
    return members.filter((m) => memberMatchesQuery(m, searchQuery));
  }, [members, searchQuery]);

  const fetchMembers = useCallback(async () => {
    if (!serverUrl) {
      setLoading(false);
      setError("서버 URL이 설정되지 않았습니다.");
      return;
    }
    setError("");
    try {
      const res = await apiClient.get(
        "/api/auth/admin/members",
      );
      setMembers(Array.isArray(res.data.members) ? res.data.members : []);
    } catch (err) {
      setError(
        err.response?.data?.message || "회원 목록을 불러오지 못했습니다.",
      );
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const { toast, showToast } = useAdminToast();

  const setPosition = async (memberId, position) => {
    const label = position === "임원진" ? "임원진" : "일반 멤버(댄서)";
    if (
      !(await manchuiModal(`이 회원을 ${label}(으)로 변경할까요?`, "confirm"))
    ) {
      return;
    }
    setBusyId(memberId);
    try {
      await apiClient.patch(
        `/api/auth/admin/members/${memberId}/position`,
        { position },
      );
      showToast(`${label}(으)로 바꿨어요`);
      setMembers((prev) => prev.map((item) => (item._id === memberId ? { ...item, position } : item)));
      setDetailMember((prev) => (prev?._id === memberId ? { ...prev, position } : prev));
    } catch (err) {
      await manchuiModal(
        err.response?.data?.message || "직책 변경에 실패했습니다.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const selectValueForMember = (m) =>
    m.position === "임원진" ? "임원진" : "댄서";

  const handleRoleSelectChange = (m, next) => {
    if (
      (m.position === "임원진" || m.position === "댄서") &&
      next === m.position
    ) {
      return;
    }
    void setPosition(m._id, next);
  };

  const removeMember = async (memberId, memberName) => {
    if (
      !(await manchuiModal(
        `「${memberName}」회원을 탈퇴(삭제) 처리할까요? 되돌릴 수 없어요.\n· 곡장인 팀은 부곡장(없으면 먼저 들어온 팀원)에게 넘어가요.\n· 앞으로의 동방 예약은 취소돼요.\n· 곡 추천 글은 '탈퇴한 부원' 이름으로 남아요.`,
        "confirm",
      ))
    ) {
      return;
    }
    setBusyId(memberId);
    try {
      await apiClient.delete(
        `/api/auth/admin/members/${memberId}`,
      );
      showToast("탈퇴 처리했어요");
      setDetailMember((prev) => (prev?._id === memberId ? null : prev));
      setMembers((prev) => prev.filter((item) => item._id !== memberId));
    } catch (err) {
      await manchuiModal(
        err.response?.data?.message || "삭제에 실패했습니다.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const roleCounts = {
    all: members.length,
    exec: members.filter((m) => m.position === "임원진").length,
    member: members.filter((m) => m.position !== "임원진").length,
  };
  /** 임원진 먼저, 그다음 이름순 */
  const shownMembers = filteredMembers
    .filter((m) => {
      if (roleFilter === "exec") return m.position === "임원진";
      if (roleFilter === "member") return m.position !== "임원진";
      return true;
    })
    .sort(
      (a, b) =>
        (b.position === "임원진") - (a.position === "임원진") ||
        String(a.username ?? "").localeCompare(String(b.username ?? ""), "ko"),
    );

  return (
    <div className="adminMember">
      <h1 className="admin-page-heading">부원 관리</h1>

      <div className="aList">
        <div className="aList__tabs" role="tablist" aria-label="직책으로 보기">
          {[
            ["all", "전체"],
            ["exec", "임원진"],
            ["member", "일반"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={roleFilter === value}
              className="aList__tab"
              onClick={() => setRoleFilter(value)}
            >
              {label}
              <span>{roleCounts[value]}</span>
            </button>
          ))}
        </div>

        <div className="aList__tools">
          <input
            id="admin-member-search"
            type="search"
            className="aList__search"
            placeholder="이름, 아이디, 이메일, 직책"
            aria-label="회원 검색"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoComplete="off"
          />
          <button
            type="button"
            className="aList__ghost"
            onClick={() => {
              setLoading(true);
              fetchMembers();
            }}
            disabled={!serverUrl || loading}
          >
            새로고침
          </button>
        </div>

        {error ? <p className="aList__error">{error}</p> : null}

        {loading ? (
          <p className="aList__empty" aria-live="polite">
            불러오는 중…
          </p>
        ) : !error && shownMembers.length === 0 ? (
          <p className="aList__empty">
            {members.length === 0 ? "등록된 회원이 없어요." : "조건에 맞는 회원이 없어요."}
          </p>
        ) : !error ? (
          <div className="aList__table adminMember__table" role="table" aria-label="회원 목록">
            <div className="aList__row aList__row--head" role="row">
              <span role="columnheader">이름</span>
              <span role="columnheader">아이디</span>
              <span role="columnheader">이메일</span>
              <span role="columnheader">직책</span>
              <span role="columnheader" aria-label="관리" />
            </div>
            {shownMembers.map((m) => {
              const isSelf = adminUser?._id && String(m._id) === String(adminUser._id);
              const isExec = m.position === "임원진";
              const disabled = busyId === m._id;
              return (
                <div key={m._id} role="row" className={`aList__row${detailMember?._id === m._id ? " aList__row--selected" : ""}`}>
                  <span role="cell" className="aList__ellipsis aList__strong">
                    {m.username ?? "—"}
                    {isSelf ? <span className="aList__tag">나</span> : null}
                  </span>
                  <span role="cell" className="aList__ellipsis aList__muted">
                    {m.Identification ?? "—"}
                  </span>
                  <span role="cell" className="aList__ellipsis aList__muted adminMember__email">
                    {m.email ?? "—"}
                  </span>
                  <span role="cell">
                    <span className="aSegment" role="radiogroup" aria-label={`${m.username ?? ""} 직책`}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!isExec}
                        disabled={disabled || Boolean(isSelf && isExec)}
                        title={isSelf && isExec ? "본인을 일반으로 바꿀 수 없어요" : undefined}
                        onClick={() => handleRoleSelectChange(m, "댄서")}
                      >
                        일반
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isExec}
                        disabled={disabled}
                        onClick={() => handleRoleSelectChange(m, "임원진")}
                      >
                        임원진
                      </button>
                    </span>
                  </span>
                  <span role="cell" className="aList__actions">
                    <button type="button" className="aList__btn" onClick={() => setDetailMember(m)}>
                      상세
                    </button>
                    <button
                      type="button"
                      className="aList__btn aList__btn--danger"
                      disabled={disabled || isSelf}
                      title={isSelf ? "본인 계정은 삭제할 수 없어요" : undefined}
                      onClick={() => removeMember(m._id, m.username || m.email || "해당")}
                    >
                      탈퇴
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {detailMember
        ? (() => {
            const index = shownMembers.findIndex((item) => item._id === detailMember._id);
            const isSelf = adminUser?._id && String(detailMember._id) === String(adminUser._id);
            const isExec = detailMember.position === "임원진";
            const busy = busyId === detailMember._id;
            return (
              <AdminPanel
                title={detailMember.username ?? "이름 없음"}
                sub={`${positionLabel(detailMember.position)} · 가입 ${formatDateTimeKo(memberJoinedDate(detailMember))}`}
                onClose={() => setDetailMember(null)}
                onPrev={index > 0 ? () => setDetailMember(shownMembers[index - 1]) : null}
                onNext={index >= 0 && index < shownMembers.length - 1 ? () => setDetailMember(shownMembers[index + 1]) : null}
                footer={
                  <button
                    type="button"
                    className="aList__btn aList__btn--danger"
                    disabled={busy || Boolean(isSelf)}
                    title={isSelf ? "본인 계정은 삭제할 수 없어요" : undefined}
                    onClick={() => void removeMember(detailMember._id, detailMember.username || detailMember.email || "해당")}
                  >
                    탈퇴 처리
                  </button>
                }
              >
                <section className="aPanel__section">
                  <h3>직책</h3>
                  <div className="aPanel__choices" role="group" aria-label="직책">
                    <button
                      type="button"
                      aria-pressed={!isExec}
                      disabled={busy || Boolean(isSelf && isExec)}
                      title={isSelf && isExec ? "본인을 일반으로 바꿀 수 없어요" : undefined}
                      onClick={() => handleRoleSelectChange(detailMember, "댄서")}
                    >
                      일반
                    </button>
                    <button type="button" aria-pressed={isExec} disabled={busy} onClick={() => handleRoleSelectChange(detailMember, "임원진")}>
                      임원진
                    </button>
                  </div>
                </section>
                <section className="aPanel__section">
                  <h3>계정</h3>
                  <PanelRows
                    rows={[
                      ["아이디", detailMember.Identification ?? "—"],
                      ["이메일", detailMember.email ?? "—"],
                      ["가입 일시", formatDateTimeKo(memberJoinedDate(detailMember))],
                    ]}
                  />
                </section>
              </AdminPanel>
            );
          })()
        : null}
      {toast}
    </div>
  );
};

export default AdminMember;
