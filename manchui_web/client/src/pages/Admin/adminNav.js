import {
  IoArchiveOutline,
  IoBusinessOutline,
  IoCalendarOutline,
  IoClipboardOutline,
  IoGiftOutline,
  IoGridOutline,
  IoHomeOutline,
  IoMusicalNotesOutline,
  IoPeopleCircleOutline,
  IoPeopleOutline,
  IoSettingsOutline,
} from "react-icons/io5";

/** 관리자 메뉴: 하는 일끼리 묶음 (PC 왼쪽 막대 · 폰 '전체' 시트가 같이 쓴다) */
export const ADMIN_NAV_GROUPS = [
  {
    key: "home",
    label: "",
    items: [{ to: "/admin", label: "홈", short: "홈", end: true, Icon: IoHomeOutline }],
  },
  {
    key: "people",
    label: "부원",
    items: [
      { to: "/admin/join", label: "가입 신청", short: "가입", Icon: IoClipboardOutline },
      { to: "/admin/member", label: "부원 관리", short: "부원", Icon: IoPeopleOutline },
    ],
  },
  {
    key: "activity",
    label: "활동",
    items: [
      { to: "/admin/team", label: "팀 관리", short: "팀", Icon: IoPeopleCircleOutline },
      { to: "/admin/practice-place", label: "연습실 예약", short: "연습실", Icon: IoBusinessOutline },
      { to: "/admin/formation", label: "대형", short: "대형", Icon: IoGridOutline },
      { to: "/admin/reservation", label: "동방 예약", short: "동방", Icon: IoCalendarOutline },
    ],
  },
  {
    key: "record",
    label: "기록 · 행사",
    items: [
      { to: "/admin/archive", label: "아카이브", short: "아카이브", Icon: IoArchiveOutline },
      { to: "/admin/recommendation", label: "곡 추천", short: "곡 추천", Icon: IoMusicalNotesOutline },
      { to: "/admin/lottery", label: "상품 추첨", short: "추첨", Icon: IoGiftOutline },
    ],
  },
  {
    key: "setting",
    label: "설정",
    items: [{ to: "/admin/setting", label: "웹 설정", short: "설정", Icon: IoSettingsOutline }],
  },
];

export const ADMIN_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

/** 폰 아래 탭 (나머지는 '전체'). 모집 중에는 가입 신청도 나온다 */
export const adminTabs = (joinOpen) =>
  ["/admin", ...(joinOpen ? ["/admin/join"] : []), "/admin/team", "/admin/practice-place", "/admin/reservation", "/admin/archive"].map(
    (to) => ADMIN_NAV_ITEMS.find((item) => item.to === to),
  );

/** 지금 주소의 메뉴 (가장 길게 맞는 것) */
export const currentAdminItem = (pathname) =>
  ADMIN_NAV_ITEMS.filter((item) => (item.end ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to)))
    .sort((a, b) => b.to.length - a.to.length)[0] ?? null;
