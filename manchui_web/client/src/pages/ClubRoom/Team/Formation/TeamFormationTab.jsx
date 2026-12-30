import React, { useCallback, useEffect, useRef, useState } from "react";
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
import { useAuth } from "../../../../context/AuthContext";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { getMemberDisplayName } from "../teamUtils";
import { uniqueTitle } from "./model/choreoList";
import { TITLE_MAX, createInitialDoc } from "./model/formationModel";
import { parseShareFile } from "./model/formationShare";
import { TEAM } from "./list/cardSpots";
import { matchRecentPlays } from "./list/recentPlays";
import { copyTitle, useChoreoActions } from "./list/useChoreoActions";
import { usePrefetchEditor } from "./list/usePrefetch";
import { t } from "./model/i18n";
import "./Formation.css";

/** 꾹 누르기로 메뉴를 여는 시간 · 손가락이 이만큼 움직이면 취소 (px) */
const LONG_PRESS_MS = 480;
const LONG_PRESS_SLOP = 8;

/**
 * 한 팀의 대형 목록 + 새로 만들기 (대형 = 안무 하나). 동아리방 팀 화면과 대형 서비스 팀 화면이 같이 쓴다.
 * backTo: 편집기에서 뒤로 가면 돌아올 곳
 */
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
  // 다른 웹에서 고친 제목과 지운 안무를 홈의 '최근 재생한 안무'에도 맞춘다
  const userId = useAuth().user?._id;
  const { data } = query;
  useEffect(() => {
    if (data) matchRecentPlays(userId, teamId, data.choreographies);
  }, [data, userId, teamId]);
  const canEdit = Boolean(query.data?.canEdit);
  usePrefetchEditor();

  // 누르면 바로 만들고 편집기로. 이름은 편집기 맨 위에서 바로 고칠 수 있게 골라 둔다
  const handleCreate = () => {
    const people = members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }));
    const make = () => createChoreography(teamId, createInitialDoc(uniqueTitle(t("새 대형"), list), people));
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
      doneText: t("'{title}'을(를) 내 대형으로 복사했어요.", { title: item.title }),
      failText: t("내 대형으로 복사하지 못했어요."),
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
  const addText = creating ? t("만드는 중") : importing ? t("가져오는 중") : t("새 대형");
  const createTile = canEdit ? (
    <li className="fmCard">
      <button
        type="button"
        className="fmCard__add"
        data-jelly="card"
        onClick={openAddMenu}
        disabled={busy != null}
        aria-haspopup="menu"
        aria-label={t("새 대형 추가")}
      >
        <span className="fmCard__addIcon" aria-hidden="true">
          {adding ? "…" : <IoAdd />}
        </span>
        <span className="fmCard__addText">{addText}</span>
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
          <p>{query.error?.response?.data?.message ?? t("대형 목록을 불러오지 못했어요.")}</p>
          <button type="button" className="fmBtn" data-jelly="chip" onClick={() => void query.refetch()}>
            {t("다시 시도")}
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="fmTab__empty">
          <p className="fmTab__emptyTitle">{t("아직 만든 대형이 없어요")}</p>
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
              {addText}
            </button>
          ) : (
            <p className="fmTab__emptyDesc">{t("곡장 · 부곡장만 만들 수 있어요")}</p>
          )}
        </div>
      ) : (
        <ul className="fmTab__grid">
          {list.map((item) => (
            <FormationCard
              key={item._id}
              item={item}
              spots={canEdit ? TEAM : undefined}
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
          label={t("새 대형")}
          onClose={closeAddMenu}
          items={[
            { key: "new", icon: <IoAdd aria-hidden />, label: t("빈 대형으로 시작"), onClick: () => void handleCreate() },
            {
              key: "import",
              icon: <IoDocumentAttachOutline aria-hidden />,
              label: t("파일에서 가져오기"),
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
          label={t("{title} 메뉴", { title: cardMenu.item.title })}
          onClose={closeCardMenu}
          items={[
            {
              key: "play",
              icon: <IoPlay aria-hidden />,
              label: t("재생"),
              onClick: () => openEditor(cardMenu.item._id),
            },
            {
              key: "personal",
              icon: <IoPersonOutline aria-hidden />,
              label: t("내 대형으로 복사"),
              disabled: busy != null,
              onClick: () => void handleCopyToPersonal(cardMenu.item),
            },
            ...(canEdit
              ? [
                  {
                    key: "edit",
                    icon: <IoCreateOutline aria-hidden />,
                    label: t("편집"),
                    onClick: () => openEditor(cardMenu.item._id, "?mode=edit"),
                  },
                  {
                    key: "copy",
                    icon: <IoCopyOutline aria-hidden />,
                    label: t("복사"),
                    disabled: busy != null,
                    onClick: () => void copy(cardMenu.item, { teamId, title: copyTitle(cardMenu.item, list) }),
                  },
                  {
                    key: "delete",
                    icon: <IoTrashOutline aria-hidden />,
                    label: t("삭제"),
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
        <p className="fmTab__hint">{t("보기 전용 · 편집 권한은 곡장 · 부곡장이 정해요")}</p>
      ) : null}
    </div>
  );
};

export default TeamFormationTab;
