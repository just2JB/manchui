import React from "react";
import { IoChevronBack } from "react-icons/io5";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { showClip } from "../../Formation/helper/helper";
import HelperLooks from "../../Formation/helper/HelperLooks";
import { useHelperSetting } from "../../Formation/helper/helperSettings";
import GumSwitch from "../GumSwitch";
import { CLUB_CLIP_ORDER } from "./clubClipSeen";
import { CLUB_HELPER } from "./clubHelperSettings";
import { CLUB_LOOKS } from "./clubLooks";
import "../Reservation/MyReservationCards.css";
import "../Mypage/Mypage.css";
import "./clubHelper.css";

/** 마이페이지 › 도우미: 켜고 끄기, 꾸미기, 사용법 영상 */
const ClubHelperPage = () => {
  const nav = useNavigate();
  const [on, setOn] = useHelperSetting(CLUB_HELPER.on);
  return (
    <div className="mypageHub myRes">
      <header className="myRes__top">
        <button type="button" className="myRes__back" onClick={() => nav("/club/mypage")} aria-label="마이페이지로">
          <IoChevronBack aria-hidden />
        </button>
        <h1 className="myRes__title">도우미</h1>
      </header>
      <section className="mypageHub__section" aria-label="도우미">
        <ul className="mypageHub__menuList">
          <li className="mypageHub__menuItem" data-spot="looks">
            <button type="button" className="mypageHub__menuRow" role="switch" aria-checked={on === 1} onClick={() => setOn(on ? 0 : 1)}>
              <span className="mypageHub__themeLabel">
                <span>도우미 켜기</span>
                <span className="mypageHub__themeHint">물어보면 그 버튼까지 알려 줘요</span>
              </span>
              <GumSwitch on={on === 1} />
            </button>
            {on ? <HelperLooks looks={CLUB_LOOKS} /> : null}
          </li>
          <li className="mypageHub__menuItem">
            <button type="button" className="mypageHub__menuRow" data-spot="clips" onClick={() => showClip(CLUB_CLIP_ORDER[0], true)}>
              <span>사용법 영상</span>
              <MdOutlineKeyboardArrowRight className="mypageHub__menuRowArrow" aria-hidden />
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
};

export default ClubHelperPage;
