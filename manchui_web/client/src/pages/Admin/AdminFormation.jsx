import React, { useEffect, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../api/apiClient";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import "./adminList.css";
import "./AdminFormation.css";

function formatDate(value) {
  const t = new Date(value);
  if (Number.isNaN(t.getTime())) return "—";
  return t.toLocaleDateString("ko-KR", { year: "2-digit", month: "numeric", day: "numeric" });
}

/** 대형 서비스 주소: 팀 대형 / 개인 대형 (임원진은 보기만) */
const openUrl = (item) => (item.teamId ? `/formation/team/${item.teamId}/${item._id}` : `/formation/me/${item._id}`);

/** 휴지통 남은 날: " · 3일 뒤 삭제" */
function trashLeft(purgeAt) {
  const ms = new Date(purgeAt).getTime() - Date.now();
  if (!Number.isFinite(ms)) return "";
  return ms <= 86400000 ? " · 곧 삭제" : ` · ${Math.ceil(ms / 86400000)}일 뒤 삭제`;
}

/** 임원진: 모든 팀 · 개인 대형 목록 · 검색 · 열어 보기 · 삭제 */
const AdminFormation = () => {
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [type, setType] = useState("all");
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [busyId, setBusyId] = useState(null);

  // 입력이 잠깐 멈추면 검색
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(input.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [input]);

  const queryKey = ["admin", "choreography", type, q, page];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await apiClient.get("/api/choreography/admin/list", { params: { type, q, page } });
      return data;
    },
    placeholderData: keepPreviousData,
  });
  const list = query.data?.choreographies ?? [];
  const total = query.data?.total ?? 0;
  const pageSize = query.data?.pageSize ?? 30;
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);

  const handleDelete = async (item) => {
    const where = item.teamId ? `${item.teamName} 팀` : `${item.ownerName || "회원"}님 개인`;
    const ok = await modal(
      `${where} 대형 '${item.title}'을(를) 지울까요?\n대형 카드 · 백업 · 메모 · 음원이 함께 지워지고 되돌릴 수 없어요.`,
      "confirm",
    );
    if (!ok) return;
    setBusyId(item._id);
    try {
      await apiClient.delete(`/api/choreography/admin/${item._id}`);
      await queryClient.invalidateQueries({ queryKey: ["admin", "choreography"] });
    } catch (error) {
      await modal(error.response?.data?.message ?? "삭제하지 못했어요.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <h1 className="admin-page-heading">대형 관리</h1>

      <div className="aList">
        <div className="aList__tabs" role="tablist" aria-label="종류로 보기">
          {[
            ["all", "전체"],
            ["team", "팀 대형"],
            ["personal", "개인 대형"],
            ["trash", "휴지통"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={type === value}
              className="aList__tab"
              onClick={() => {
                setType(value);
                setPage(0);
              }}
            >
              {label}
              {type === value && query.data ? <span>{total}</span> : null}
            </button>
          ))}
        </div>

        <div className="aList__tools">
          <input
            type="search"
            className="aList__search"
            placeholder="대형 이름, 팀 이름, 만든 사람"
            aria-label="대형 검색"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="off"
          />
          <button type="button" className="aList__ghost" onClick={() => void query.refetch()} disabled={query.isFetching}>
            새로고침
          </button>
        </div>

        {query.isError ? (
          <p className="aList__error">{query.error?.response?.data?.message ?? "대형 목록을 불러오지 못했어요."}</p>
        ) : query.isPending ? (
          <p className="aList__empty" aria-live="polite">
            불러오는 중…
          </p>
        ) : list.length === 0 ? (
          <p className="aList__empty">{q ? "조건에 맞는 대형이 없어요." : "아직 만든 대형이 없어요."}</p>
        ) : (
          <div className="aList__table adminFormation__table" role="table" aria-label="대형 목록">
            <div className="aList__row aList__row--head" role="row">
              <span role="columnheader">대형</span>
              <span role="columnheader">소속</span>
              <span role="columnheader">인원 · 대형</span>
              <span role="columnheader">수정</span>
              <span role="columnheader" aria-label="관리" />
            </div>
            {list.map((item) => (
              <div key={item._id} role="row" className="aList__row">
                <span role="cell" className="aList__ellipsis aList__strong">
                  {item.title}
                  {item.hasAudio ? <span className="aList__tag">음원</span> : null}
                  {item.shared ? <span className="aList__tag">링크 공유</span> : null}
                  {item.trashed ? (
                    <span className="aList__tag adminFormation__trashTag" title="휴지통에 있어요. 기간이 지나면 자동으로 완전히 지워져요.">
                      휴지통{trashLeft(item.purgeAt)}
                    </span>
                  ) : null}
                </span>
                <span role="cell" className="aList__ellipsis aList__muted adminFormation__owner">
                  {item.teamId ? (
                    <>
                      <span
                        className="adminFormation__dot"
                        style={item.teamColor ? { background: item.teamColor } : undefined}
                        aria-hidden
                      />
                      {item.teamName}
                    </>
                  ) : (
                    `개인 · ${item.ownerName || "알 수 없음"}`
                  )}
                </span>
                <span role="cell" className="aList__muted adminFormation__stats">
                  {item.dancerCount}명 · {item.formationCount}개
                </span>
                <span role="cell" className="aList__ellipsis aList__muted adminFormation__time">
                  {formatDate(item.updatedAt)}
                  {item.updatedByName ? ` · ${item.updatedByName}` : ""}
                </span>
                <span role="cell" className="aList__actions">
                  {item.trashed ? null : (
                  <a
                    className="aList__btn"
                    href={openUrl(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="새 창에서 보기 (보기만)"
                  >
                    열기
                  </a>
                  )}
                  <button
                    type="button"
                    className="aList__btn aList__btn--danger"
                    disabled={busyId === item._id}
                    onClick={() => void handleDelete(item)}
                  >
                    삭제
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}

        {lastPage > 0 ? (
          <div className="adminFormation__pager">
            <button type="button" className="aList__ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              이전
            </button>
            <span className="aList__muted">
              {page + 1} / {lastPage + 1}
            </span>
            <button
              type="button"
              className="aList__ghost"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => p + 1)}
            >
              다음
            </button>
          </div>
        ) : null}
      </div>
    </>
  );
};

export default AdminFormation;
