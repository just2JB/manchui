import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { whenIdle } from "../../utils/whenIdle";
import { prefetchClubTab } from "./clubTabPrefetch";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./ClubRoomNavbar.css";
import { IoPersonOutline, IoArrowBackOutline } from "react-icons/io5";
import Gum from "../../components/Gum/Gum";
import UserAvatar from "../../components/UserAvatar/UserAvatar";
import { holdJelly } from "../../utils/jelly";
import { ClubNavIcon } from "./ClubNavIcons";
import ClubSeat from "./helper/ClubSeat";
import { useNavMark } from "./useNavMark";
import { useAuth } from "../../context/AuthContext";

/** 하단 탭(모바일)과 사이드바(PC)가 같은 목록을 사용. spot: 도우미가 가리킬 이름 (helper/clubTopics.js) */
const NAV_ITEMS = [
  {
    path: "/club",
    label: "홈",
    icon: "home",
    spot: "tab-home",
    isActive: (pathname) => (pathname.replace(/\/+$/, "") || "/") === "/club",
  },
  {
    path: "/club/team",
    label: "팀",
    icon: "team",
    spot: "tab-team",
    isActive: (pathname) => pathname.startsWith("/club/team"),
  },
  {
    path: "/club/reservation",
    label: "예약",
    icon: "reservation",
    spot: "tab-reservation",
    isActive: (pathname) => pathname.startsWith("/club/reservation"),
  },
  {
    path: "/club/recommend",
    label: "추천",
    sideLabel: "노래 추천",
    icon: "recommend",
    spot: "tab-recommend",
    isActive: (pathname) => pathname.startsWith("/club/recommend"),
  },
  {
    path: "/club/mypage",
    label: "내 정보",
    sideLabel: "마이페이지",
    icon: "mypage",
    spot: "tab-mypage",
    isActive: (pathname) => pathname.startsWith("/club/mypage"),
  },
];

const ClubRoomNavbar = () => {
  const location = useLocation();
  const nav = useNavigate();
  const { user } = useAuth();
  const barRef = useRef(null);
  const barMarkRef = useRef(null);
  const sideRef = useRef(null);
  const sideMarkRef = useRef(null);
  const here = NAV_ITEMS.findIndex((item) => item.isActive(location.pathname));
  /** 방금 누른 탭: 새 화면을 그리기 전에 표시부터 옮긴다. 주소가 바뀌면 주소를 따른다 */
  const [going, setGoing] = useState(null);
  const [seenKey, setSeenKey] = useState(location.key);
  if (seenKey !== location.key) {
    setSeenKey(location.key);
    setGoing(null);
  }
  const activeIndex = going ?? here;
  const hidden = location.pathname.includes("/club/team/join");
  useNavMark(barRef, barMarkRef, activeIndex, hidden, "bar");
  useNavMark(sideRef, sideMarkRef, activeIndex, hidden, "side");
  const queryClient = useQueryClient();
  const userId = user?._id;

  /** 다른 탭에 있는 동안 한가할 때 예약 탭 코드 · 데이터를 미리 받아 둔다 */
  useEffect(() => {
    if (location.pathname.startsWith("/club/reservation")) return undefined;
    return whenIdle(() => prefetchClubTab("/club/reservation", queryClient, userId));
  }, [location.pathname, queryClient, userId]);
  const warmTab = (path) => prefetchClubTab(path, queryClient, userId);

  if (hidden) {
    return <div className="ClubRoomNavbar ClubRoomNavbar--joinOnly" />;
  }

  const goTab = (index) => {
    const { path } = NAV_ITEMS[index];
    if (index === here) {
      nav(path);
      return;
    }
    setGoing(index);
    // 표시가 움직이기 시작한 화면이 나간 다음에 새 화면을 그린다
    requestAnimationFrame(() => setTimeout(() => nav(path)));
  };

  const items = NAV_ITEMS.map((item, index) => ({ ...item, active: index === activeIndex }));

  const itemClass = (base, { active }) => (active ? `${base} ${base}--active` : base);

  return (
    <>
      <nav ref={barRef} className="ClubRoomBottomNav" aria-label="클럽룸 하단 메뉴" data-spot-bar>
        <Gum ref={barMarkRef} className="ClubRoomBottomNav__mark" />
        {items.map((item, index) => {
          return (
            <button
              key={item.path}
              type="button"
              className={itemClass("ClubRoomBottomNav__item", item)}
              data-spot={item.spot}
              onClick={() => goTab(index)}
              data-jelly="none"
              onPointerDown={(e) => holdJelly(e, e.currentTarget, "tab", e.currentTarget.firstElementChild)}
              onPointerEnter={() => warmTab(item.path)}
              onTouchStart={() => warmTab(item.path)}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
            >
              <span className="ClubRoomBottomNav__iconWrap" aria-hidden="true">
                {item.icon === "mypage" && user?.avatarVersion ? (
                  // 내 사진이 있으면 '마이' 탭은 사진으로 (선택되면 고리)
                  <UserAvatar
                    user={user}
                    size={22}
                    fallback="icon"
                    className={`ClubRoomBottomNav__avatar${item.active ? " is-active" : ""}`}
                  />
                ) : (
                  <ClubNavIcon name={item.icon} active={item.active} className="ClubRoomBottomNav__icon" />
                )}
              </span>
              <span className="ClubRoomBottomNav__label">{item.label}</span>
            </button>
          );
        })}
        <ClubSeat className="clSeat--bar" />
      </nav>

      <nav className="ClubRoomSideNav" aria-label="어시스턴트 메뉴">
        <Link to="/" className="ClubRoomSideNav__brand">
          <span className="ClubRoomSideNav__logo">MANCHUI</span>
          <span className="ClubRoomSideNav__brandSub">어시스턴트</span>
        </Link>
        <ClubSeat className="clSeat--side" />

        <div ref={sideRef} className="ClubRoomSideNav__tabs">
          <Gum ref={sideMarkRef} className="ClubRoomSideNav__mark" />
          <ul className="ClubRoomSideNav__list">
            {items.map((item, index) => {
              return (
                <li key={item.path}>
                  <button
                    type="button"
                    className={itemClass("ClubRoomSideNav__item", item)}
                    data-spot={item.spot}
                    data-jelly="row"
                    onClick={() => goTab(index)}
                    onPointerEnter={() => warmTab(item.path)}
                    onTouchStart={() => warmTab(item.path)}
                    aria-current={item.active ? "page" : undefined}
                  >
                    <ClubNavIcon name={item.icon} active={item.active} className="ClubRoomSideNav__icon" />
                    <span>{item.sideLabel ?? item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="ClubRoomSideNav__footer">
          {user ? (
            <button
              type="button"
              className="ClubRoomSideNav__user"
              data-jelly="row"
              onClick={() => nav("/club/mypage")}
            >
              <span className="ClubRoomSideNav__avatar" aria-hidden>
                {user.avatarVersion ? (
                  <UserAvatar user={user} size={34} className="ClubRoomSideNav__avatarImg" />
                ) : (
                  <IoPersonOutline />
                )}
              </span>
              <span className="ClubRoomSideNav__userText">
                <span className="ClubRoomSideNav__userName">
                  {user.username ?? "이름 없음"}
                </span>
                <span className="ClubRoomSideNav__userSub">{user.position === "임원진" ? "임원진 · 내 정보" : "내 정보"}</span>
              </span>
            </button>
          ) : null}
          {user?.position === "임원진" && (
            <Link to="/admin" className="ClubRoomSideNav__exit ClubRoomSideNav__admin" data-jelly="row">
              관리자 페이지 이동 <span aria-hidden="true">→</span>
            </Link>
          )}
          <Link to="/" className="ClubRoomSideNav__exit" data-jelly="row">
            <IoArrowBackOutline aria-hidden />
            메인 사이트로
          </Link>
        </div>
      </nav>
    </>
  );
};

export default ClubRoomNavbar;
