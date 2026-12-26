import React from "react";
import { SERVICE_NAME } from "../shell/formationBrand";
import { DemoDevice, DemoPlayer, DemoVideo } from "./AppDemos";
import { DemoAudio, DemoBuild, DemoPath, DemoTeam, DemoTemplate, DemoView } from "./FormationDemos";
import WebAndApp, { APP_ID } from "./WebAndApp";
import LoginStage from "../login/LoginStage";
import { mobileOs, storesFor } from "../login/appStores";
import { k, t } from "../../ClubRoom/Team/Formation/model/i18n";

const BOTH = [
  { Demo: DemoBuild, title: k("대형 짜기"), text: k("무대 칸에 맞춰 끌어다 놓기. 이름과 색으로 구분.") },
  { Demo: DemoTemplate, title: k("프리셋"), text: k("줄 · V · 사선 · 원을 인원수에 맞춰 한 번에.") },
  { Demo: DemoPath, title: k("동선 재생"), text: k("대형 사이의 이동을 점선으로 미리 보고 재생.") },
  { Demo: DemoAudio, title: k("음원 맞추기"), text: k("박자 맞추기, 배속, 구간 반복, 카운트다운.") },
  { Demo: DemoTeam, title: k("팀과 같이"), text: k("팀원 모두 같은 대형. 편집 권한은 팀에서.") },
  { Demo: DemoView, title: k("연습 때 보기"), text: k("무대 전체 보기와 대형마다 남기는 메모.") },
];
const APP_ONLY = [
  { Demo: DemoVideo, title: k("영상과 함께 재생"), text: k("연습 영상을 무대 옆에 두고 같은 장면끼리 맞춰 재생.") },
  { Demo: DemoPlayer, title: k("영상 · 음원 플레이어"), text: k("구간 반복, 배속, 좌우 반전. 파일은 폴더로 정리.") },
  { Demo: DemoDevice, title: k("기기에 저장#소개"), text: k("로그인도 인터넷도 없이 만들고 재생.") },
];

/** 기능마다 실제처럼 움직이는 작은 시연 */
const Features = ({ title, items }) => (
  <section>
    <h2 className="fmAbout__heading">{title}</h2>
    <ul className="fmAbout__grid">
      {items.map(({ Demo, title: name, text }) => (
        <li key={String(name)} className="fmAbout__item">
          <div className="fmAbout__demo">
            <Demo />
          </div>
          <h3>{t(name)}</h3>
          <p>{t(text)}</p>
        </li>
      ))}
    </ul>
  </section>
);

/** 폰 · 태블릿은 스토어로 바로, 컴퓨터는 아래의 앱 받기로. 받을 스토어가 없으면(출시 전) 없다 */
const GetApp = () => {
  const { open } = storesFor(navigator);
  if (open.length === 0) return null;
  const to = mobileOs(navigator) ? { href: open[0].url, target: "_blank", rel: "noopener noreferrer" } : { href: `#${APP_ID}` };
  return (
    <a {...to} className="fmAbout__app" data-jelly="chip">
      {t("앱 받기")}
    </a>
  );
};

/** 소개: 웹과 앱에 모두 있는 것, 앱에만 있는 것, 둘의 차이와 앱 받기 */
const FormationAbout = ({ onStart, startLabel }) => (
  <div className="fmAbout">
    <div className="fmAbout__hero">
      <LoginStage className="fmAbout__stage" />
      <div className="fmAbout__intro">
        <h1 className="fmAbout__name">{SERVICE_NAME}</h1>
        <p className="fmAbout__lead">
          {t("“제 자리 여기예요?”")}
          <br />{t("그 질문에 답하는 춤 대형 편집기")}
        </p>
        <div className="fmAbout__actions">
          <button type="button" className="fmAbout__start" data-jelly="chip" onClick={onStart}>
            {startLabel}
          </button>
          <GetApp />
        </div>
      </div>
    </div>
    <Features title={t("웹과 앱 모두")} items={BOTH} />
    <Features title={t("앱에서만")} items={APP_ONLY} />
    <WebAndApp />
  </div>
);

export default FormationAbout;
