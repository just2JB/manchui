import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IoAdd,
  IoCopyOutline,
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
import FormationCard, { CardSkeletons } from "../ClubRoom/Team/Formation/FormationCard";
import StagePreview from "../ClubRoom/Team/Formation/StagePreview";
import { DANCER_COLORS, TITLE_MAX, createInitialDoc, uniqueTitle } from "../ClubRoom/Team/Formation/formationModel";
import HomeSection from "./HomeSection";
import { myTeamsKey, useMyTeams } from "./useMyTeams";
import "../ClubRoom/Team/Formation/Formation.css";

const personalListKey = ["choreography", "personal"];

/** 두 줄에서 V 로: 무엇을 만드는 곳인지 보여 주는 그림 (앱 EmptyHome 과 같다) */
const SAMPLE = {
  w: 10,
  h: 7.5,
  dots: [
    [1.6, 1.6, 1.2, 3.4, 0],
    [3.8, 3.4, 3.1, 4.9, 2],
    [5, 1.2, 5, 6.4, 9],
    [6.2, 3.4, 6.9, 4.9, 4],
    [8.4, 1.6, 8.8, 3.4, 6],
  ].map(([x, y, toX, toY, color]) => ({ x, y, c: DANCER_COLORS[color], to: { x: toX, y: toY } })),
};

const shareUrl = (item) => `${window.location.origin}/formation/me/${item._id}?key=${encodeURIComponent(item.shareKey)}`;

/** 대형 서비스 홈 '내 대형': 나만 편집하는 개인 대형 · 링크로 보기 공유 · 팀으로 복사 */
const PersonalFormations = () => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null); // "create" | 작업 중인 대형 id
  const [menu, setMenu] = useState(null); // { item, x, y, step: "main" | "team" }
  const closeMenu = useCallback(() => setMenu(null), []);

  // 팀으로 복사: 편집할 수 있는 팀만
  const teamsQuery = useMyTeams();
  const teams = (teamsQuery.data?.teams ?? []).filter((t) => t.canEdit);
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
      await modal("보기 링크를 복사했어요.\n받은 사람은 로그인한 뒤 볼 수 있어요.");
    } catch {
      await modal(`복사하지 못했어요. 이 주소를 보내 주세요.\n${shareUrl(item)}`);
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
        void queryClient.invalidateQueries({ queryKey: myTeamsKey });
        await modal(`'${team.name}' 팀 대형으로 복사했어요.`);
      },
      "팀으로 복사하지 못했어요.",
    );

  const handleDelete = async (item) => {
    const ok = await modal(`'${item.title}'을(를) 휴지통으로 옮길까요?`, "confirm");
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

  const creating = busy === "create";
  const addButton = (
    <button type="button" className="fmHome__new" onClick={() => void handleCreate()} disabled={busy != null}>
      <IoAdd aria-hidden />
      {creating ? "만드는 중" : "새 대형"}
    </button>
  );
  // 팀 대형도 없는 처음 온 사람인지는 두 목록을 다 받은 뒤에 안다
  const waiting = query.isPending || (!query.isError && list.length === 0 && teamsQuery.isPending);
  const first = list.length === 0 && !teamsQuery.data?.choreographies?.length;

  return (
    <HomeSection title="내 대형" action={waiting || query.isError || first ? null : addButton}>
      {waiting ? (
        <CardSkeletons />
      ) : query.isError ? (
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? "내 대형을 불러오지 못했어요."}</p>
          <button type="button" className="fmBtn" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </div>
      ) : list.length ? (
        <ul className="fmTab__grid">
          {list.map((item) => (
            <FormationCard
              key={item._id}
              item={item}
              shared={Boolean(item.shareKey)}
              onOpen={() => open(item._id, "?mode=edit")}
              onPlay={() => open(item._id)}
              busy={busy === item._id}
              onMenu={(e) => openMenu(item, e)}
              liProps={{ onContextMenu: (e) => openMenu(item, e) }}
            />
          ))}
        </ul>
      ) : first ? (
        <div className="fmFirst">
          <StagePreview preview={SAMPLE} className="fmFirst__stage" />
          <p className="fmFirst__title">첫 대형을 만들어 보세요</p>
          {addButton}
        </div>
      ) : (
        <p className="fmTab__empty">아직 만든 대형이 없어요</p>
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
    </HomeSection>
  );
};

export default PersonalFormations;
