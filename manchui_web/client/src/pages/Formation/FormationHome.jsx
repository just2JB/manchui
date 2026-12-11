import React from "react";
import FormationHeader from "./FormationHeader";
import PersonalFormations from "./PersonalFormations";
import TeamFormationsAll from "./TeamFormationsAll";

/** 대형 서비스 첫 화면: 팀 대형(내 모든 팀, 카드마다 팀 표시) + 내 대형(개인) */
const FormationHome = () => (
  <>
    <FormationHeader />
    <main className="fmHome">
      <section className="fmHome__section" aria-labelledby="fm-home-teams">
        <h2 id="fm-home-teams" className="fmHome__title">
          팀 대형
        </h2>
        <TeamFormationsAll />
      </section>
      <section className="fmHome__section" aria-labelledby="fm-home-mine">
        <h2 id="fm-home-mine" className="fmHome__title">
          내 대형
        </h2>
        <PersonalFormations />
      </section>
    </main>
  </>
);

export default FormationHome;
