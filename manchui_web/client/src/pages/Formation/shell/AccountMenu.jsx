import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { popJelly } from "../../../utils/jelly";
import { useMenuDismiss } from "../../ClubRoom/Team/Formation/ui/useDismiss";
import { DOCS } from "../legal/formationContact";
import { useAccountActions } from "./useAccountActions";

const ITEM = { role: "menuitem", className: "fmAppBar__menuItem", "data-jelly": "row" };

/** 계정 버튼을 누르면 뜨는 메뉴. boxRef: 버튼까지 담은 요소 (버튼을 다시 누르는 것은 바깥을 누른 것이 아니다) */
const AccountMenu = ({ boxRef, onClose }) => {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { link, unlink, remove } = useAccountActions();
  useMenuDismiss(boxRef, onClose, { alone: true });

  /** 대형 계정. 동아리방에 로그인해 둔 계정으로 쓰는 중이면 없다 */
  const { account } = user;
  /** 메뉴를 닫고 한다 */
  const pick = (job) => () => {
    onClose();
    void job();
  };
  const leave = async () => {
    await logout();
    nav("/formation/login", { replace: true, state: { stay: true } });
  };

  return (
    <div ref={popJelly} className="fmAppBar__menu" role="menu">
      <p className="fmAppBar__menuName">
        {user.username || user.nickname || "나"}
        {account?.linked ? <span>동아리 계정 연동됨</span> : null}
      </p>
      <Link {...ITEM} to="/formation/trash" onClick={onClose}>
        휴지통
      </Link>
      {account ? (
        <button {...ITEM} type="button" onClick={pick(account.linked ? unlink : link)}>
          {account.linked ? "동아리 계정 연동 풀기" : "동아리 계정 연동하기"}
        </button>
      ) : (
        <Link {...ITEM} to="/club" onClick={onClose}>
          동아리방으로
        </Link>
      )}
      <hr className="fmAppBar__menuLine" />
      <Link {...ITEM} to="/formation/about" onClick={onClose}>
        소개
      </Link>
      {Object.values(DOCS).map(({ to, label }) => (
        <Link {...ITEM} key={to} to={to} onClick={onClose}>
          {label}
        </Link>
      ))}
      <hr className="fmAppBar__menuLine" />
      <button {...ITEM} type="button" onClick={pick(leave)}>
        로그아웃
      </button>
      {account ? (
        <button {...ITEM} type="button" className="fmAppBar__menuItem fmAppBar__menuItem--danger" onClick={pick(remove)}>
          계정 삭제
        </button>
      ) : null}
    </div>
  );
};

export default AccountMenu;
