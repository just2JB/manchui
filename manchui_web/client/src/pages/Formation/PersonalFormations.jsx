import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IoAdd,
  IoCopyOutline,
  IoEllipsisHorizontal,
  IoLinkOutline,
  IoPeopleOutline,
  IoPlay,
  IoTrashOutline,
} from "react-icons/io5";
import {
  copyChoreography,
  createPersonalChoreography,
  deleteChoreography,
  fetchPersonalChoreographies,
  setChoreographyShare,
} from "../../api/choreographyApi";
import { clubKeys } from "../../queries/clubQueryKeys";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import StageMenu from "../ClubRoom/Team/Formation/StageMenu";
import { TITLE_MAX, createInitialDoc } from "../ClubRoom/Team/Formation/formationModel";
import "../ClubRoom/Team/Formation/Formation.css";

const personalListKey = ["choreography", "personal"];

function uniqueTitle(base, list) {
  const taken = new Set(list.map((item) => item.title));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i += 1) {
    const candidate = `${base} ${i}`.slice(0, TITLE_MAX);
    if (!taken.has(candidate)) return candidate;
  }
}

const shareUrl = (item) => `${window.location.origin}/formation/me/${item._id}?key=${encodeURIComponent(item.shareKey)}`;

/** 대형 서비스 홈 '내 대형': 나만 편집하는 개인 대형 · 링크로 보기 공유 · 팀으로 복사 */
const PersonalFormations = ({ teams }) => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null); // "create" | 작업 중인 대형 id
  const [menu, setMenu] = useState(null); // { item, x, y, step: "main" | "team" }
  const closeMenu = useCallback(() => setMenu(null), []);

  const query = useQuery({
    queryKey: personalListKey,
    queryFn: fetchPersonalChoreographies,
    staleTime: 10_000,
  });
  const list = query.data?.choreographies ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: personalListKey });
  const open = (id, q = "") => nav(`/formation/me/${id}${q}`, { state: { back: "/formation" } });

  const run = async (key, task, failText) => {
    if (busy) return;
    setBusy(key);
    try {
      await task();
    } catch (error) {
      await modal(error.response?.data?.message ?? failText);
    } finally {
      setBusy(null);
    }
  };

  const handleCreate = () =>
    run(
      "create",
      async () => {
        const people = Array.from({ length: 4 }, () => ({}));
        const created = await createPersonalChoreography(createInitialDoc(uniqueTitle("새 대형", list), people));
        void refresh();
        open(created._id, "?mode=edit");
      },
      "대형을 만들지 못했어요.",
    );

  const copyLink = async (item) => {
    try {
      await navigator.clipboard.writeText(shareUrl(item));
      await modal("보기 링크를 복사했어요. 링크를 받은 동아리 회원은 이 대형을 볼 수 있어요.");
    } catch {
      await modal(`이 링크를 복사해 보내세요.\n${shareUrl(item)}`);
    }
  };

  const handleShare = (item, enabled) =>
    run(
      item._id,
      async () => {
        const { shareKey } = await setChoreographyShare(item._id, enabled);
        await refresh();
        if (enabled) await copyLink({ ...item, shareKey });
      },
      "공유 설정을 바꾸지 못했어요.",
    );

  const handleCopy = (item) =>
    run(
      item._id,
      async () => {
        await copyChoreography(item._id, { title: uniqueTitle(`${item.title} 복사본`.slice(0, TITLE_MAX), list) });
        await refresh();
      },
      "대형을 복사하지 못했어요.",
    );

  const handleCopyToTeam = (item, team) =>
    run(
      item._id,
      async () => {
        await copyChoreography(item._id, { teamId: team._id });
        void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(team._id) });
        await modal(`'${item.title}'을(를) ${team.name} 팀 대형으로 복사했어요.`);
      },
      "팀으로 복사하지 못했어요.",
    );

  const handleDelete = async (item) => {
    const ok = await modal(`'${item.title}'을(를) 지울까요?\n모든 대형 카드와 음원이 함께 지워지고 되돌릴 수 없어요.`, "confirm");
    if (!ok) return;
    await run(item._id, async () => {
      await deleteChoreography(item._id);
      await refresh();
    }, "대형을 지우지 못했어요.");
  };

  const openMenu = (item, e) => {
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect?.();
    const x = e.clientX || (r ? r.left + r.width / 2 : 0);
    const y = e.clientY || (r ? r.top + r.height / 2 : 0);
    setMenu({ item, x, y, step: "main" });
  };

  const menuItems = (item) =>
    menu.step === "team"
      ? teams.map((team) => ({
          key: team._id,
          icon: <IoPeopleOutline aria-hidden />,
          label: team.name,
          onClick: () => void handleCopyToTeam(item, team),
        }))
      : [
          { key: "play", icon: <IoPlay aria-hidden />, label: "재생", onClick: () => open(item._id) },
          ...(item.shareKey
            ? [
                { key: "link", icon: <IoLinkOutline aria-hidden />, label: "보기 링크 복사", onClick: () => void copyLink(item) },
                { key: "unshare", icon: <IoLinkOutline aria-hidden />, label: "링크 공유 끄기", onClick: () => void handleShare(item, false) },
              ]
            : [{ key: "share", icon: <IoLinkOutline aria-hidden />, label: "링크로 공유", onClick: () => void handleShare(item, true) }]),
          { key: "copy", icon: <IoCopyOutline aria-hidden />, label: "복사", onClick: () => void handleCopy(item) },
          ...(teams.length
            ? [
                {
                  key: "team",
                  icon: <IoPeopleOutline aria-hidden />,
                  label: "팀 대형으로 복사",
                  keepOpen: true,
                  onClick: () => setMenu((m) => (m ? { ...m, step: "team" } : m)),
                },
              ]
            : []),
          { key: "delete", icon: <IoTrashOutline aria-hidden />, label: "삭제", danger: true, onClick: () => void handleDelete(item) },
        ];

  return (
    <div className="fmTab">
      {query.isPending ? (
        <ul className="fmTab__grid" aria-busy="true">
          {[0, 1].map((i) => (
            <li key={i} className="fmCard fmCard--skeleton" />
          ))}
        </ul>
      ) : query.isError ? (
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? "내 대형을 불러오지 못했어요."}</p>
          <button type="button" className="fmBtn" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </div>
      ) : (
        <ul className="fmTab__grid">
          {list.map((item) => (
            <li key={item._id} className="fmCard" onContextMenu={(e) => openMenu(item, e)}>
              <button
                type="button"
                className="fmCard__open"
                onClick={() => open(item._id, "?mode=edit")}
                aria-label={`${item.title} 편집`}
              >
                <span className="fmCard__icon" aria-hidden="true">
                  <IoPlay />
                </span>
                <strong className="fmCard__title">{item.title}</strong>
                <span className="fmCard__stats">
                  <span>인원 {item.dancerCount}</span>
                  <span>대형 {item.formationCount}</span>
                  {item.shareKey ? <span>링크 공유 중</span> : null}
                </span>
              </button>
              <div className="fmCard__actions">
                <button
                  type="button"
                  className="fmCard__copy"
                  onClick={(e) => openMenu(item, e)}
                  disabled={busy != null}
                  aria-haspopup="menu"
                  aria-label={`${item.title} 메뉴`}
                  title="메뉴"
                >
                  {busy === item._id ? "…" : <IoEllipsisHorizontal aria-hidden />}
                </button>
              </div>
            </li>
          ))}
          <li className="fmCard">
            <button
              type="button"
              className="fmCard__add"
              onClick={() => void handleCreate()}
              disabled={busy != null}
              aria-label="새 대형 만들기"
            >
              <span className="fmCard__addIcon" aria-hidden="true">
                {busy === "create" ? "…" : <IoAdd />}
              </span>
              <span className="fmCard__addText">{busy === "create" ? "만드는 중" : "새 대형"}</span>
            </button>
          </li>
        </ul>
      )}

      {menu ? (
        <StageMenu
          x={menu.x}
          y={menu.y}
          label={menu.step === "team" ? "복사할 팀" : `${menu.item.title} 메뉴`}
          onClose={closeMenu}
          items={menuItems(menu.item)}
        />
      ) : null}
    </div>
  );
};

export default PersonalFormations;
