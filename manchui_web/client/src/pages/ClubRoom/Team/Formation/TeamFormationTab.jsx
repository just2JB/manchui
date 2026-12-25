import React, { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  IoAdd,
  IoCopyOutline,
  IoCreateOutline,
  IoDocumentAttachOutline,
  IoPersonOutline,
  IoPlay,
  IoTrashOutline,
} from "react-icons/io5";
import { createChoreography, fetchTeamChoreographies } from "../../../../api/choreographyApi";
import PopMenu from "./ui/PopMenu";
import FormationCard, { CardSkeletons } from "./list/FormationCard";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { getMemberDisplayName } from "../teamUtils";
import { uniqueTitle } from "./model/choreoList";
import { TITLE_MAX, createInitialDoc } from "./model/formationModel";
import { parseShareFile } from "./model/formationShare";
import { copyTitle, useChoreoActions } from "./list/useChoreoActions";
import { usePrefetchEditor } from "./list/usePrefetch";
import "./Formation.css";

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
  const { busy, create, copy, remove } = useChoreoActions();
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
  usePrefetchEditor();

  // 누르면 바로 만들고 편집기로. 이름은 편집기 맨 위에서 바로 고칠 수 있게 골라 둔다
  const handleCreate = () => {
    const people = members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }));
    const make = () => createChoreography(teamId, createInitialDoc(uniqueTitle("새 대형", list), people));
    return create("create", make, (made) => openEditor(made._id, "?mode=edit", { isNew: true }));
  };

  // 다른 팀에서 내보낸 데이터 파일로 새 안무 만들기
  const fileRef = useRef(null);
  const handleImport = async (file) => {
    if (!file) return;
    let source;
    try {
      source = parseShareFile(await file.text());
    } catch (error) {
      await modal(error.message);
      return;
    }
    const title = uniqueTitle(source.title.slice(0, TITLE_MAX), list);
    await create(
      "import",
      () => createChoreography(teamId, { ...source, title }),
      (made) => openEditor(made._id, "?mode=edit"),
    );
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

  const handleCopyToPersonal = (item) =>
    copy(item, {}, {
      doneText: `'${item.title}'을(를) 내 대형으로 복사했어요.`,
      failText: "내 대형으로 복사하지 못했어요.",
    });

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
        data-jelly="card"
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
        <CardSkeletons count={2} />
      ) : query.isError ? (
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? "대형 목록을 불러오지 못했어요."}</p>
          <button type="button" className="fmBtn" data-jelly="chip" onClick={() => void query.refetch()}>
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
              data-jelly="chip"
              onClick={openAddMenu}
              disabled={busy != null}
              aria-haspopup="menu"
            >
              <IoAdd aria-hidden />
              {creating ? "만드는 중" : importing ? "가져오는 중" : "새 대형"}
            </button>
          ) : (
            <p className="fmTab__emptyDesc">곡장 · 부곡장만 만들 수 있어요</p>
          )}
        </div>
      ) : (
        <ul className="fmTab__grid">
          {list.map((item) => (
            <FormationCard
              key={item._id}
              item={item}
              liProps={pressHandlers(item)}
              onOpen={() => openEditor(item._id, canEdit ? "?mode=edit" : "")}
              onPlay={() => openEditor(item._id)}
              busy={busy === item._id}
              onMenu={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setCardMenu({ item, x: r.left + r.width / 2, y: r.bottom });
              }}
            />
          ))}
          {createTile}
        </ul>
      )}

      {addMenu ? (
        <PopMenu
          jelly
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
        <PopMenu
          jelly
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
                    onClick: () => void copy(cardMenu.item, { teamId, title: copyTitle(cardMenu.item, list) }),
                  },
                  {
                    key: "delete",
                    icon: <IoTrashOutline aria-hidden />,
                    label: "삭제",
                    danger: true,
                    disabled: busy != null,
                    onClick: () => void remove(cardMenu.item),
                  },
                ]
              : []),
          ]}
        />
      ) : null}

      {!query.isPending && !canEdit && query.isSuccess ? (
        <p className="fmTab__hint">보기 전용 · 편집 권한은 곡장 · 부곡장이 정해요</p>
      ) : null}
    </div>
  );
};

export default TeamFormationTab;
