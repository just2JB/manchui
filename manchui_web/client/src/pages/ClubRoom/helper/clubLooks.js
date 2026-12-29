import { CLUB_HELPER } from "./clubHelperSettings";

/** 동아리방에서 고를 수 있는 도우미. 색은 캐릭터마다 정해져 있다. 맨 앞이 처음 모습이다 @type {import("../../Formation/helper/helperLook").Looks} */
export const CLUB_LOOKS = {
  figures: [
    { key: "beer", name: "맥주", look: "wave", ink: "#ffcb2e" },
    { key: "soju", name: "소주", look: "smooth", ink: "#35b56a" },
    { key: "pudding", name: "푸딩", look: "smooth", ink: "#ff655c" },
  ],
  figure: CLUB_HELPER.figure,
  ring: CLUB_HELPER.ring,
};
