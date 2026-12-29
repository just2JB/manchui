import React from "react";
import { useNavigate } from "react-router-dom";
import { IoArrowBack } from "react-icons/io5";

/** 목록에서 들어온 화면의 제목 줄: 목록으로 돌아가는 버튼과 제목 */
const PageHead = ({ backLabel, children }) => {
  const nav = useNavigate();
  return (
    <div className="fmHome__head">
      <button type="button" className="fmHome__back" data-jelly="icon" onClick={() => nav("/formation")} aria-label={backLabel}>
        <IoArrowBack aria-hidden />
      </button>
      <h1 className="fmHome__teamName">{children}</h1>
    </div>
  );
};

export default PageHead;
