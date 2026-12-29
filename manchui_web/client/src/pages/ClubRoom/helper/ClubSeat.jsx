import React from "react";
import { useAuth } from "../../../context/AuthContext";
import HelperSeat from "../../Formation/helper/HelperSeat";
import { CLUB_HELPER } from "./clubHelperSettings";
import { CLUB_LOOKS } from "./clubLooks";
import "./clubHelper.css";

/** 동아리방에서 도우미가 앉는 자리: 모든 화면의 오른쪽 위 (ClubRoomLayout.jsx). 로그인한 사람에게만 */
const ClubSeat = () => {
  const { user } = useAuth();
  return user ? (
    <div className="clSeat">
      <HelperSeat hints setting={CLUB_HELPER.on} looks={CLUB_LOOKS} />
    </div>
  ) : null;
};

export default ClubSeat;
