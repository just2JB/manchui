import React from "react";
import { useNavigate } from "react-router-dom";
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
        <FormationAbout startLabel={user ? undefined : "로그인하고 시작하기"} onStart={() => nav("/formation")} />
      </main>
    </>
  );
};

export default FormationIntro;
