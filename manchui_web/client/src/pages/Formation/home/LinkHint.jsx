import React, { useState } from "react";
import { IoClose, IoLinkOutline } from "react-icons/io5";
import { goLink } from "../../../api/formationSession";
import { useAuth } from "../../../context/AuthContext";
import { useManchuiModal } from "../../../hooks/ManchuiModal";

const OFF_KEY = "fmLinkHintOff";

function wasClosed() {
  try {
    return localStorage.getItem(OFF_KEY) === "1";
  } catch {
    return false;
  }
}

/** 동아리 계정을 아직 연동하지 않은 사람에게 보이는 한 줄. 닫으면 다시 나오지 않는다 (계정 메뉴에는 남아 있다) */
const LinkHint = () => {
  const { user } = useAuth();
  const modal = useManchuiModal();
  const [closed, setClosed] = useState(wasClosed);
  const [busy, setBusy] = useState(false);
  if (closed || !user?.account || user.account.linked) return null;

  const link = async () => {
    setBusy(true);
    try {
      await goLink();
    } catch (error) {
      setBusy(false);
      await modal(error.response?.data?.message ?? "연동을 시작하지 못했어요.");
    }
  };
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(OFF_KEY, "1");
    } catch {
      /* 저장 못 해도 이번에는 닫는다 */
    }
  };

  return (
    <div className="fmNotice">
      <IoLinkOutline className="fmNotice__icon" aria-hidden />
      <p className="fmNotice__text">동아리 팀 대형도 여기에서 보기</p>
      <button type="button" className="fmNotice__btn" data-jelly="chip" onClick={() => void link()} disabled={busy}>
        연동하기
      </button>
      <button type="button" className="fmNotice__close" data-jelly="icon" onClick={close} aria-label="닫기">
        <IoClose aria-hidden />
      </button>
    </div>
  );
};

export default LinkHint;
