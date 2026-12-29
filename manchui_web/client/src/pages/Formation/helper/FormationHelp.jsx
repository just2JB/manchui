import React, { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { IoChevronForward } from "react-icons/io5";
import { fetchPersonalChoreographies } from "../../../api/choreographyApi";
import { personalListKey } from "../../../queries/choreoQueries";
import { bounceJelly } from "../../../utils/jelly";
import { useChoreoActions } from "../../ClubRoom/Team/Formation/list/useChoreoActions";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import PillSwitch from "../../ClubRoom/Team/Formation/ui/PillSwitch";
import PageHead from "../home/PageHead";
import FormationHeader from "../shell/FormationHeader";
import { showClip } from "./helper";
import { CLIP_IDS } from "./helperClips";
import { HELPER_COLORS, HELPER_FIGURES, HELPER_RINGS, useHelperLook } from "./helperLook";
import { HELPER, useHelperSetting } from "./helperSettings";
import JellyBody from "./JellyBody";
import RingSample from "./RingSample";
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
            {on ? <Looks /> : null}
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

/** 고르면 큰 캐릭터가 바로 바뀌며 출렁인다 */
const Looks = () => {
  const { color, setColor, figureAt, setFigure, ringAt, setRing, ink, figure, own } = useHelperLook();
  const bigRef = useRef(null);
  const change = (set) => (i) => {
    set(i);
    bounceJelly(bigRef.current);
  };
  return (
    <div className="fmLooks">
      <div className="fmLooks__top">
        <span ref={bigRef} className="fmLooks__big">
          <JellyBody size={72} color={ink} figure={figure} />
        </span>
        <Picks
          name="fm-helper-color"
          title={t("도우미 색")}
          className="fmLooks__swatches"
          at={color}
          onPick={change(setColor)}
          items={HELPER_COLORS.map(([value, name]) => ({
            key: value,
            name: t(name),
            show: <span className="fmLooks__paint" style={{ background: value }} />,
          }))}
        />
      </div>
      <h2 className="fmLooks__title">{t("캐릭터")}</h2>
      <Picks
        name="fm-helper-figure"
        title={t("캐릭터")}
        className="fmLooks__tiles"
        at={figureAt}
        onPick={change(setFigure)}
        items={HELPER_FIGURES.map(({ key, name }) => ({ key, name: t(name), show: <JellyBody size={28} color={ink} figure={key} /> }))}
      />
      <h2 className="fmLooks__title">{t("테두리")}</h2>
      <Picks
        name="fm-helper-ring"
        title={t("테두리")}
        className="fmLooks__tiles"
        at={ringAt}
        onPick={setRing}
        items={HELPER_RINGS.map(({ look, name }) => ({
          key: look ?? "own",
          name: t(name),
          show: (
            <>
              <RingSample look={look ?? own} color={ink} width={40} />
              {look ? null : <span className="fmLooks__auto">{t("맞춤")}</span>}
            </>
          ),
        }))}
      />
    </div>
  );
};

/** 하나를 고르는 그림들. items: { key, name, show }[] */
const Picks = ({ name, title, className, at, onPick, items }) => (
  <div className={className} role="radiogroup" aria-label={title}>
    {items.map((one, i) => (
      <label key={one.key} className="fmLooks__pick" title={one.name}>
        <input type="radio" name={name} checked={i === at} onChange={() => onPick(i)} aria-label={one.name} />
        {one.show}
      </label>
    ))}
  </div>
);

export default FormationHelp;
