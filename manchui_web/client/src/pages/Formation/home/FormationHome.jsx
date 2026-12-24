import React from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import FormationHeader from "../shell/FormationHeader";
import LinkHint from "./LinkHint";
import PersonalFormations from "./PersonalFormations";
import TeamFormations from "./TeamFormations";

/** 첫 화면: 내 대형, 그 아래로 내가 속한 팀마다 한 구역 (앱의 클라우드 탭과 같다) */
const FormationHome = () => {
  const [params] = useSearchParams();
  // 예전에는 소개가 이 화면의 탭이었다
  if (params.get("tab") === "about") return <Navigate to="/formation/about" replace />;

  return (
    <>
      <FormationHeader />
      <main className="fmHome">
        <LinkHint />
        <PersonalFormations />
        <TeamFormations />
      </main>
    </>
  );
};

export default FormationHome;
