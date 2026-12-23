import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import FormationAbout from "./FormationAbout";
import FormationHeader from "./FormationHeader";

/** 소개 화면 (/formation/about). 로그인하지 않아도 볼 수 있다 */
const FormationIntro = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <FormationHeader />
      <main className="fmHome">
        <FormationAbout startLabel={user ? "내 대형 보기" : "시작하기"} onStart={() => nav("/formation")} />
        <p className="fmLegal">
          <Link to="/formation/privacy">개인정보 처리방침</Link>
        </p>
      </main>
    </>
  );
};

export default FormationIntro;
