import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import FormationAbout from "./FormationAbout";
import FormationHeader from "../shell/FormationHeader";
import LegalLinks from "../legal/LegalLinks";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 소개 화면 (/formation/about). 로그인하지 않아도 볼 수 있다 */
const FormationIntro = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <FormationHeader />
      <main className="fmHome">
        <FormationAbout startLabel={user ? t("내 대형 보기") : t("시작하기")} onStart={() => nav("/formation")} />
        <LegalLinks />
      </main>
    </>
  );
};

export default FormationIntro;
