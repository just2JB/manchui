import React, { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IoAdd,
  IoCopyOutline,
  IoCreateOutline,
  IoDocumentAttachOutline,
  IoPersonOutline,
  IoPlay,
  IoTrashOutline,
} from "react-icons/io5";
import {
  copyChoreography,
  createChoreography,
  deleteChoreography,
  fetchTeamChoreographies,
} from "../../../../api/choreographyApi";
import StageMenu from "./StageMenu";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { getMemberDisplayName } from "../teamUtils";
import { TITLE_MAX, createInitialDoc } from "./formationModel";
import { parseShareFile } from "./formationShare";

/** 겹치지 않는 이름: "새 대형", "새 대형 2", … */
function uniqueTitle(base, list) {
  const taken = new Set(list.map((item) => item.title));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i += 1) {
    const candidate = `${base} ${i}`.slice(0, TITLE_MAX);
    if (!taken.has(candidate)) return candidate;
  }
}
import "./Formation.css";

function timeAgo(value) {
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day}일 전`;
  return new Date(t).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

/** 꾹 누르기로 메뉴를 여는 시간 · 손가락이 이만큼 움직이면 취소 (px) */
const LONG_PRESS_MS = 480;
const LONG_PRESS_SLOP = 8;

/** 팀 메인 '대형' 탭: 안무 목록 + 새로 만들기 (대형 = 안무 하나) */
/** backTo: 편집기에서 뒤로 가면 돌아올 곳 (동아리방 팀 화면 / 대형 서비스 팀 화면) */
const TeamFormationTab = ({ teamId, members, backTo = `/club/team/${teamId}?tab=formation` }) => {
  const nav = useNavigate();
  // 대형 편집기는 대형 서비스(/formation) 안에서 연다
  const openEditor = (id, query = "", extraState = {}) =>
    nav(`/formation/team/${teamId}/${id}${query}`, { state: { back: backTo, ...extraState } });
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null); // "create" | 복사·삭제 중인 안무 id
  const [cardMenu, setCardMenu] = useState(null); // { item, x, y } 우클릭 · 꾹 누르기
  const pressRef = useRef(null); // { timer, x, y }
  const suppressClickRef = useRef(false); // 꾹 눌러 메뉴를 연 뒤 따라오는 클릭은 무시
  const closeCardMenu = useCallback(() => setCardMenu(null), []);
  const [addMenu, setAddMenu] = useState(null); // { x, y } 새 대형 메뉴
  const closeAddMenu = useCallback(() => setAddMenu(null), []);

  const query = useQuery({
    queryKey: clubKeys.teamChoreographies(teamId),
    queryFn: () => fetchTeamChoreographies(teamId),
    staleTime: 10_000,
    enabled: Boolean(teamId),
  });
  const list = query.data?.choreographies ?? [];
  const canEdit = Boolean(query.data?.canEdit);

  // 누르면 바로 만들고 편집기로. 이름은 편집기 맨 위에서 바로 고칠 수 있게 골라 둔다
  const handleCreate = async () => {
    if (busy) return;
    setBusy("create");
    try {
      const people = members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }));
      const created = await createChoreography(teamId, createInitialDoc(uniqueTitle("새 대형", list), people));
      void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
      openEditor(created._id, "?mode=edit", { isNew: true });
    } catch (error) {
      await modal(error.response?.data?.message ?? "대형을 만들지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  // 다른 팀에서 내보낸 데이터 파일로 새 안무 만들기
  const fileRef = useRef(null);
  const handleImport = async (file) => {
    if (!file || busy) return;
    setBusy("import");
    try {
      const source = parseShareFile(await file.text());
      const created = await createChoreography(teamId, {
        ...source,
        title: uniqueTitle(source.title.slice(0, TITLE_MAX), list),
      });
      void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
      openEditor(created._id, "?mode=edit");
    } catch (error) {
      await modal(error.response?.data?.message ?? error.message ?? "파일을 가져오지 못했어요.");
    } finally {
      setBusy(null);
    }
  };
  const fileInput = canEdit ? (
    <input
      ref={fileRef}
      type="file"
      accept=".json,application/json"
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        void handleImport(file);
      }}
    />
  ) : null;
  const importing = busy === "import";

  // 안무 통째로 복사 (인원 · 대형 · 동선 · 음원 연결까지)
  const handleCopy = async (item) => {
    if (busy) return;
    setBusy(item._id);
    try {
      await copyChoreography(item._id, {
        teamId,
        title: uniqueTitle(`${item.title} 복사본`.slice(0, TITLE_MAX), list),
      });
      await queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
    } catch (error) {
      await modal(error.response?.data?.message ?? "대형을 복사하지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  // 내 대형(개인)으로 복사: 원본은 그대로, 음원까지 한 벌
  const handleCopyToPersonal = async (item) => {
    if (busy) return;
    setBusy(item._id);
    try {
      await copyChoreography(item._id);
      void queryClient.invalidateQueries({ queryKey: ["choreography", "personal"] });
      await modal(`'${item.title}'을(를) 내 대형으로 복사했어요.`);
    } catch (error) {
      await modal(error.response?.data?.message ?? "내 대형으로 복사하지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (item) => {
    if (busy) return;
    const ok = await modal(`'${item.title}'을(를) 지울까요?
모든 대형 카드가 함께 지워지고 되돌릴 수 없어요.`, "confirm");
    if (!ok) return;
    setBusy(item._id);
    try {
      await deleteChoreography(item._id);
      await queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
    } catch (error) {
      await modal(error.response?.data?.message ?? "대형을 지우지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  /* 카드 우클릭 · 꾹 누르기 → 메뉴 */
  const cancelPress = () => {
    if (pressRef.current) window.clearTimeout(pressRef.current.timer);
    pressRef.current = null;
  };
  const pressHandlers = (item) => ({
    onPointerDown: (e) => {
      if (e.pointerType === "mouse") return; // 마우스는 우클릭으로
      cancelPress();
      const { clientX: x, clientY: y } = e;
      pressRef.current = {
        x,
        y,
        timer: window.setTimeout(() => {
          pressRef.current = null;
          suppressClickRef.current = true;
          navigator.vibrate?.(10);
          setCardMenu({ item, x, y });
        }, LONG_PRESS_MS),
      };
    },
    onPointerMove: (e) => {
      const p = pressRef.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LONG_PRESS_SLOP) cancelPress();
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    onPointerLeave: cancelPress,
    onContextMenu: (e) => {
      e.preventDefault();
      cancelPress();
      setCardMenu({ item, x: e.clientX, y: e.clientY });
    },
    onClickCapture: (e) => {
      if (!suppressClickRef.current) return;
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  });

  const creating = busy === "create";
  // 목록 맨 끝 칸: 카드와 같은 크기의 점선 칸
  // 새 대형 칸 하나: 누르면 '빈 대형으로 시작 · 파일 가져오기' 메뉴
  const openAddMenu = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAddMenu({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };
  const adding = creating || importing;
  const createTile = canEdit ? (
    <li className="fmCard">
      <button
        type="button"
        className="fmCard__add"
        onClick={openAddMenu}
        disabled={busy != null}
        aria-haspopup="menu"
        aria-label="새 대형 추가"
      >
        <span className="fmCard__addIcon" aria-hidden="true">
          {adding ? "…" : <IoAdd />}
        </span>
        <span className="fmCard__addText">{creating ? "만드는 중" : importing ? "가져오는 중" : "새 대형"}</span>
      </button>
    </li>
  ) : null;

  return (
    <div className="fmTab">
      {fileInput}
      {query.isPending ? (
        <ul className="fmTab__grid" aria-busy="true">
          {[0, 1].map((i) => (
            <li key={i} className="fmCard fmCard--skeleton" />
          ))}
        </ul>
      ) : query.isError ? (
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? "대형 목록을 불러오지 못했어요."}</p>
          <button type="button" className="fmBtn" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="fmTab__empty">
          <p className="fmTab__emptyTitle">아직 만든 대형이 없어요</p>
          {canEdit ? (
            <button
              type="button"
              className="fmTab__create"
              onClick={openAddMenu}
              disabled={busy != null}
              aria-haspopup="menu"
            >
              <IoAdd aria-hidden />
              {creating ? "만드는 중…" : importing ? "가져오는 중…" : "첫 대형 만들기"}
            </button>
          ) : (
            <p className="fmTab__emptyDesc">곡장·부곡장이 대형을 만들면 여기에서 볼 수 있어요.</p>
          )}
        </div>
      ) : (
        <ul className="fmTab__grid">
          {list.map((item) => (
            <li key={item._id} className="fmCard" {...pressHandlers(item)}>
              <button
                type="button"
                className="fmCard__open"
                onClick={() => openEditor(item._id, canEdit ? "?mode=edit" : "")}
                aria-label={`${item.title} ${canEdit ? "편집" : "보기"}`}
              >
                <span className="fmCard__icon" aria-hidden="true">
                  <IoPlay />
                </span>
                <strong className="fmCard__title">{item.title}</strong>
                <span className="fmCard__stats">
                  <span>인원 {item.dancerCount}</span>
                  <span>대형 {item.formationCount}</span>
                </span>
                {item.updatedAt ? (
                  <span className="fmCard__time">
                    {timeAgo(item.updatedAt)}
                    {item.updatedByName ? ` · ${item.updatedByName}` : ""}
                  </span>
                ) : null}
              </button>
              {/* 재생 모드는 재생 모양 버튼으로 (카드 아이콘 자리에 겹쳐 둔다) */}
              <button
                type="button"
                className="fmCard__play"
                onClick={() => openEditor(item._id)}
                aria-label={`${item.title} 재생`}
                title="재생 모드"
              >
                <IoPlay aria-hidden />
              </button>
              {canEdit ? (
                <div className="fmCard__actions">
                  <button
                    type="button"
                    className="fmCard__copy"
                    onClick={() => void handleCopy(item)}
                    disabled={busy != null}
                    aria-label={`${item.title} 복사`}
                    title="대형 복사"
                  >
                    {busy === item._id ? "…" : <IoCopyOutline aria-hidden />}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
          {createTile}
        </ul>
      )}

      {addMenu ? (
        <StageMenu
          x={addMenu.x}
          y={addMenu.y}
          label="새 대형"
          onClose={closeAddMenu}
          items={[
            { key: "new", icon: <IoAdd aria-hidden />, label: "빈 대형으로 시작", onClick: () => void handleCreate() },
            {
              key: "import",
              icon: <IoDocumentAttachOutline aria-hidden />,
              label: "파일에서 가져오기",
              onClick: () => fileRef.current?.click(),
            },
          ]}
        />
      ) : null}

      {cardMenu ? (
        <StageMenu
          x={cardMenu.x}
          y={cardMenu.y}
          label={`${cardMenu.item.title} 메뉴`}
          onClose={closeCardMenu}
          items={[
            {
              key: "play",
              icon: <IoPlay aria-hidden />,
              label: "재생",
              onClick: () => openEditor(cardMenu.item._id),
            },
            {
              key: "personal",
              icon: <IoPersonOutline aria-hidden />,
              label: "내 대형으로 복사",
              disabled: busy != null,
              onClick: () => void handleCopyToPersonal(cardMenu.item),
            },
            ...(canEdit
              ? [
                  {
                    key: "edit",
                    icon: <IoCreateOutline aria-hidden />,
                    label: "편집",
                    onClick: () => openEditor(cardMenu.item._id, "?mode=edit"),
                  },
                  {
                    key: "copy",
                    icon: <IoCopyOutline aria-hidden />,
                    label: "복사",
                    disabled: busy != null,
                    onClick: () => void handleCopy(cardMenu.item),
                  },
                  {
                    key: "delete",
                    icon: <IoTrashOutline aria-hidden />,
                    label: "삭제",
                    danger: true,
                    disabled: busy != null,
                    onClick: () => void handleDelete(cardMenu.item),
                  },
                ]
              : []),
          ]}
        />
      ) : null}

      {!query.isPending && !canEdit && query.isSuccess ? (
        <p className="fmTab__hint">보기 전용이에요. 편집 권한은 곡장·부곡장이 팀 설정에서 열 수 있어요.</p>
      ) : null}
    </div>
  );
};

export default TeamFormationTab;
