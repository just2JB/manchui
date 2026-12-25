import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  closeFormationService,
  getAccount,
  openFormationService,
  refreshAccount,
  signOut,
  subscribeAccount,
} from "../../../api/formationSession";
import { AuthContext, useAuth } from "../../../context/AuthContext";

/**
 * 대형 서비스 화면의 로그인. 구글 · 카카오 · Apple 로 로그인한 대형 계정이 먼저고,
 * 없으면 동아리방에 로그인해 둔 계정으로 이어서 쓴다 (동아리방의 팀 화면에서 대형을 바로 열 수 있게).
 * 아래 화면들은 어느 쪽이든 useAuth 로 똑같이 쓴다. 대형 계정이면 user.account 가 있다.
 */
const FormationAuthProvider = ({ children }) => {
  const club = useAuth();
  const account = useSyncExternalStore(subscribeAccount, getAccount);
  // 아래 화면이 첫 요청을 보내기 전에 연다 (effect 는 자식 것이 먼저 돈다)
  useState(openFormationService);
  useEffect(() => {
    openFormationService();
    return closeFormationService;
  }, []);

  const accountId = account?._id;
  useEffect(() => {
    if (accountId) refreshAccount().catch(() => {});
  }, [accountId]);

  const value = useMemo(
    () =>
      account
        ? { ...club, user: { _id: account._id, username: account.name, account }, sessionReady: true, logout: signOut }
        : club,
    [club, account],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default FormationAuthProvider;
