import React from "react";
import AppInstall from "../login/AppInstall";
import { SERVICE_NAME } from "../shell/formationBrand";
import { DemoAudio, DemoBuild, DemoPath, DemoTeam, DemoTemplate, DemoView } from "./FormationDemos";
import LoginStage from "../login/LoginStage";

const FEATURES = [
  { Demo: DemoBuild, title: "대형 짜기", text: "무대 칸에 맞춰 끌어다 놓기. 이름과 색으로 구분." },
  { Demo: DemoTemplate, title: "프리셋", text: "줄 · V · 사선 · 원을 인원수에 맞춰 한 번에." },
  { Demo: DemoPath, title: "동선 재생", text: "대형 사이의 이동을 점선으로 미리 보고 재생." },
  { Demo: DemoAudio, title: "음원 맞추기", text: "박자 맞추기, 배속, 구간 반복, 카운트다운." },
  { Demo: DemoTeam, title: "팀과 같이", text: "팀원 모두 같은 대형. 편집 권한은 팀에서." },
  { Demo: DemoView, title: "연습 때 보기", text: "무대 전체 보기와 대형마다 남기는 메모." },
];

/** 소개: 기능마다 실제처럼 움직이는 작은 시연 */
const FormationAbout = ({ onStart, startLabel }) => (
  <div className="fmAbout">
    <div className="fmAbout__hero">
      <LoginStage className="fmAbout__stage" />
      <div className="fmAbout__intro">
        <h1 className="fmAbout__name">{SERVICE_NAME}</h1>
        <p className="fmAbout__lead">
          “제 자리 여기예요?”
          <br />그 질문에 답하는 춤 대형 편집기
        </p>
        <button type="button" className="fmAbout__start" data-jelly="chip" onClick={onStart}>
          {startLabel}
        </button>
      </div>
    </div>
    <ul className="fmAbout__grid">
      {FEATURES.map(({ Demo, title, text }) => (
        <li key={title} className="fmAbout__item">
          <div className="fmAbout__demo">
            <Demo />
          </div>
          <strong>{title}</strong>
          <p>{text}</p>
        </li>
      ))}
    </ul>
    <AppInstall />
  </div>
);

export default FormationAbout;
