import React from "react";
import { useSearchParams } from "react-router-dom";
import FormationHeader from "./FormationHeader";
import FormationAbout from "./FormationAbout";
import PersonalFormations from "./PersonalFormations";
import TeamFormationsAll from "./TeamFormationsAll";

const TABS = [
  ["list", "목록"],
  ["about", "소개"],
];

/** 여기에요? 첫 화면: 목록(팀 대형 + 내 대형) · 소개 탭 */
const FormationHome = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "about" ? "about" : "list";

  return (
    <>
      <FormationHeader />
      <main className="fmHome">
        <div className="fmHome__tabs" role="tablist" aria-label="보기">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              className="fmHome__tab"
              onClick={() => setParams(value === "list" ? {} : { tab: value }, { replace: true })}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "about" ? (
          <FormationAbout onStart={() => setParams({}, { replace: true })} />
        ) : (
          <>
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
          </>
        )}
      </main>
    </>
  );
};

export default FormationHome;
