import React from "react";
import { useAuth } from "../../../context/AuthContext";
import HelperSeat from "../../Formation/helper/HelperSeat";
import { CLUB_HELPER } from "./clubHelperSettings";
import "./clubHelper.css";

/** 동아리방에서 도우미가 앉는 자리. 로그인한 사람에게만 @param {{ className?: string }} props */
const ClubSeat = ({ className }) => {
  const { user } = useAuth();
  return user ? <HelperSeat hints setting={CLUB_HELPER.on} className={className} /> : null;
};

export default ClubSeat;
