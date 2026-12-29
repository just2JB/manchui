import React from "react";
import { useQuery } from "@tanstack/react-query";
import { IoChevronForward } from "react-icons/io5";
import { fetchPersonalChoreographies } from "../../../api/choreographyApi";
import { personalListKey } from "../../../queries/choreoQueries";
import { useChoreoActions } from "../../ClubRoom/Team/Formation/list/useChoreoActions";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import PillSwitch from "../../ClubRoom/Team/Formation/ui/PillSwitch";
import PageHead from "../home/PageHead";
import FormationHeader from "../shell/FormationHeader";
import { showClip } from "./helper";
import { CLIP_IDS } from "./helperClips";
import HelperLooks from "./HelperLooks";
import { HELPER, useHelperSetting } from "./helperSettings";
import { useStartPractice } from "./useStartPractice";
import "../../ClubRoom/Team/Formation/Formation.css";
import "./helper.css";

/** 도움말: 도우미 켜고 끄기 · 꾸미기, 연습 다시 하기, 사용법 영상 (앱 설정의 HelperGroup 과 같다) */
const FormationHelp = () => {
  const [on, setOn] = useHelperSetting(HELPER.on);
  const { busy, create } = useChoreoActions();
  const { data } = useQuery({ queryKey: personalListKey, queryFn: fetchPersonalChoreographies, staleTime: 10_000 });
  const start = useStartPractice(create, data?.choreographies ?? []);
  return (
    <>
      <FormationHeader />
      <main className="fmHome fmHome--narrow">
        <PageHead backLabel={t("목록으로")}>{t("도움말")}</PageHead>
        <ul className="fmRows">
          <li data-spot="jelly">
            <div className="fmHelp__row">
              <span>{t("도우미")}</span>
              <PillSwitch label={t("도우미")} checked={on === 1} onChange={(next) => setOn(next ? 1 : 0)} />
            </div>
            {on ? <HelperLooks /> : null}
          </li>
          <li>
            <button type="button" className="fmHelp__row" data-jelly="row" data-spot="practice" disabled={busy != null} onClick={() => void start()}>
              <span>{busy ? t("만드는 중") : t("사용법 연습")}</span>
              <IoChevronForward aria-hidden />
            </button>
          </li>
          <li>
            <button type="button" className="fmHelp__row" data-jelly="row" data-spot="clips" onClick={() => showClip(CLIP_IDS[0], true)}>
              <span>{t("사용법 영상")}</span>
              <IoChevronForward aria-hidden />
            </button>
          </li>
        </ul>
      </main>
    </>
  );
};

export default FormationHelp;
