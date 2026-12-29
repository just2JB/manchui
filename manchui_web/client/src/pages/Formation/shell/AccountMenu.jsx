import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { CONNECTIONS } from "../../../api/formationSession";
import { useAuth } from "../../../context/AuthContext";
import { popJelly } from "../../../utils/jelly";
import { useMenuDismiss } from "../../ClubRoom/Team/Formation/ui/useDismiss";
import { DOCS } from "../legal/formationContact";
import { useAccountActions } from "./useAccountActions";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

const ITEM = { role: "menuitem", className: "fmAppBar__menuItem", "data-jelly": "row" };

/** 계정 버튼을 누르면 뜨는 메뉴. boxRef: 버튼까지 담은 요소 (버튼을 다시 누르는 것은 바깥을 누른 것이 아니다) */
const AccountMenu = ({ boxRef, onClose }) => {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { unlink, remove } = useAccountActions();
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
        {user.username || user.nickname || t("나")}
        {account?.linked ? <span>{t("동아리 계정 연동됨")}</span> : null}
      </p>
      <Link {...ITEM} data-spot="trash" to="/formation/trash" onClick={onClose}>
        {t("휴지통")}
      </Link>
      {account ? (
        <Link {...ITEM} data-spot="logins" to={CONNECTIONS} onClick={onClose}>
          {t("로그인 방법")}
        </Link>
      ) : null}
      {account?.linked ? (
        <button {...ITEM} type="button" onClick={pick(unlink)}>
          {t("동아리 계정 연동 풀기")}
        </button>
      ) : null}
      {account ? null : (
        <Link {...ITEM} to="/club" onClick={onClose}>
          {t("동아리방으로")}
        </Link>
      )}
      <hr className="fmAppBar__menuLine" />
      <Link {...ITEM} data-spot="help" to="/formation/help" onClick={onClose}>
        {t("도움말")}
      </Link>
      <Link {...ITEM} to="/formation/about" onClick={onClose}>
        {t("소개")}
      </Link>
      {Object.values(DOCS).map(({ to, label }) => (
        <Link {...ITEM} key={to} to={to} onClick={onClose}>
          {t(label)}
        </Link>
      ))}
      <hr className="fmAppBar__menuLine" />
      <button {...ITEM} type="button" onClick={pick(leave)}>
        {t("로그아웃")}
      </button>
      {account ? (
        <button {...ITEM} type="button" className="fmAppBar__menuItem fmAppBar__menuItem--danger" onClick={pick(remove)}>
          {t("계정 삭제")}
        </button>
      ) : null}
    </div>
  );
};

export default AccountMenu;
