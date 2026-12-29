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
  createPersonalChoreography,
  fetchPersonalChoreographies,
  setChoreographyShare,
} from "../../../api/choreographyApi";
import { patchSummary, personalListKey } from "../../../queries/choreoQueries";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import PopMenu from "../../ClubRoom/Team/Formation/ui/PopMenu";
import FormationCard, { CardSkeletons } from "../../ClubRoom/Team/Formation/list/FormationCard";
import { MINE, MINE_WITH_TEAM } from "../../ClubRoom/Team/Formation/list/cardSpots";
import StagePreview from "../../ClubRoom/Team/Formation/list/StagePreview";
import { uniqueTitle } from "../../ClubRoom/Team/Formation/model/choreoList";
import { DANCER_COLORS, createInitialDoc } from "../../ClubRoom/Team/Formation/model/formationModel";
import { copyTitle, useChoreoActions } from "../../ClubRoom/Team/Formation/list/useChoreoActions";
import { usePrefetchEditor } from "../../ClubRoom/Team/Formation/list/usePrefetch";
import { HELPER, useHelperOn, useHelperSetting } from "../helper/helperSettings";
import { useStartPractice } from "../helper/useStartPractice";
import WelcomeCard from "../helper/WelcomeCard";
import HomeSection from "./HomeSection";
import { useMyTeams } from "./useMyTeams";
import "../../ClubRoom/Team/Formation/Formation.css";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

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
  const { busy, run, create, copy, remove } = useChoreoActions();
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
  usePrefetchEditor();
  const open = (id, q = "") => nav(`/formation/me/${id}${q}`, { state: { back: "/formation" } });

  const handleCreate = () => {
    const people = Array.from({ length: 4 }, () => ({}));
    const make = () => createPersonalChoreography(createInitialDoc(uniqueTitle(t("새 대형"), list), people));
    return create("create", make, (made) => open(made._id, "?mode=edit"));
  };

  const copyLink = async (item) => {
    try {
      await navigator.clipboard.writeText(shareUrl(item));
      await modal(t("보기 링크를 복사했어요.\n받은 사람은 로그인한 뒤 볼 수 있어요."));
    } catch {
      await modal(t("복사하지 못했어요. 이 주소를 보내 주세요.\n{url}", { url: shareUrl(item) }));
    }
  };

  const handleShare = (item, enabled) =>
    run(
      item._id,
      async () => {
        const { shareKey } = await setChoreographyShare(item._id, enabled);
        patchSummary(queryClient, item._id, { shareKey });
        if (enabled) await copyLink({ ...item, shareKey });
      },
      t("공유 설정을 바꾸지 못했어요."),
    );

  const handleCopyToTeam = (item, team) =>
    copy(item, { teamId: team._id }, {
      doneText: t("'{name}' 팀 대형으로 복사했어요.", { name: team.name }),
      failText: t("팀으로 복사하지 못했어요."),
    });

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
          { key: "play", icon: <IoPlay aria-hidden />, label: t("재생"), onClick: () => open(item._id) },
          ...(item.shareKey
            ? [
                {
                  key: "link",
                  spot: "menu-link",
                  icon: <IoLinkOutline aria-hidden />,
                  label: t("보기 링크 복사"),
                  onClick: () => void copyLink(item),
                },
                { key: "unshare", icon: <IoLinkOutline aria-hidden />, label: t("링크 공유 끄기"), onClick: () => void handleShare(item, false) },
              ]
            : [
                {
                  key: "share",
                  spot: "menu-link",
                  icon: <IoLinkOutline aria-hidden />,
                  label: t("링크로 공유"),
                  onClick: () => void handleShare(item, true),
                },
              ]),
          { key: "copy", icon: <IoCopyOutline aria-hidden />, label: t("복사"), onClick: () => void copy(item, { title: copyTitle(item, list) }) },
          ...(teams.length
            ? [
                {
                  key: "team",
                  spot: "menu-team",
                  icon: <IoPeopleOutline aria-hidden />,
                  label: t("팀 대형으로 복사"),
                  keepOpen: true,
                  onClick: () => setMenu((m) => (m ? { ...m, step: "team" } : m)),
                },
              ]
            : []),
          { key: "delete", icon: <IoTrashOutline aria-hidden />, label: t("삭제"), danger: true, onClick: () => void remove(item) },
        ];

  // 팀 대형도 없는 처음 온 사람인지는 두 목록을 다 받은 뒤에 안다
  const waiting = query.isPending || (!query.isError && list.length === 0 && teamsQuery.isPending);
  const first = list.length === 0 && !teamsQuery.data?.choreographies?.length;

  /** 고칠 수 있는 대형이 하나도 없으면 새로 만드는 것부터 안내한다 */
  const none = list.length === 0 && !teamsQuery.data?.choreographies?.some((one) => teams.some((team) => team._id === one.teamId));

  // 처음 온 사람에게 연습을 권한다
  const helperOn = useHelperOn();
  const [met, setMet] = useHelperSetting(HELPER.met);
  const practice = useStartPractice(create, list);

  const creating = busy === "create";
  const addButton = (
    <button
      type="button"
      className="fmHome__new"
      data-jelly="chip"
      data-spot={none ? "new-doc doc" : "new-doc"}
      onClick={() => void handleCreate()}
      disabled={busy != null}
    >
      <IoAdd aria-hidden />
      {creating ? t("만드는 중") : t("새 대형")}
    </button>
  );
  return (
    <HomeSection title={t("내 대형")} action={waiting || query.isError || first ? null : addButton}>
      {waiting ? (
        <CardSkeletons />
      ) : query.isError ? (
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? t("내 대형을 불러오지 못했어요.")}</p>
          <button type="button" className="fmBtn" data-jelly="chip" onClick={() => void query.refetch()}>
            {t("다시 시도")}
          </button>
        </div>
      ) : list.length ? (
        <ul className="fmTab__grid">
          {list.map((item) => (
            <FormationCard
              key={item._id}
              item={item}
              spots={teams.length ? MINE_WITH_TEAM : MINE}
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
          <p className="fmFirst__title">{t("아직 만든 대형이 없어요")}</p>
          {addButton}
          {helperOn && !met ? <WelcomeCard busy={busy != null} onStart={() => void practice()} onSkip={() => setMet(1)} /> : null}
        </div>
      ) : (
        <p className="fmTab__empty">{t("아직 만든 대형이 없어요")}</p>
      )}

      {menu ? (
        <PopMenu
          jelly
          x={menu.x}
          y={menu.y}
          label={menu.step === "team" ? t("복사할 팀") : t("{title} 메뉴", { title: menu.item.title })}
          onClose={closeMenu}
          items={menuItems(menu.item)}
        />
      ) : null}
    </HomeSection>
  );
};

export default PersonalFormations;
