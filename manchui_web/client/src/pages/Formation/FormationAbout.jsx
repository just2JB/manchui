import React from "react";
import { Link } from "react-router-dom";
import AppInstall from "./AppInstall";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";
import { DemoAudio, DemoBuild, DemoPath, DemoTeam, DemoTemplate, DemoView } from "./FormationDemos";

const FEATURES = [
  {
    Demo: DemoBuild,
    title: "대형 짜기",
    text: "무대 칸 위에 인원을 끌어다 놓으면 딱 맞춰져요. 이름 · 색으로 누가 누군지 바로 보여요.",
  },
  {
    Demo: DemoTemplate,
    title: "템플릿",
    text: "줄 · V · 사선 · 원 같은 자주 쓰는 대형을 인원수에 맞춰 한 번에 놓고, 간격도 바로 조절해요.",
  },
  {
    Demo: DemoPath,
    title: "동선 재생",
    text: "카드와 카드 사이 이동을 곡선 동선으로 보여 줘요. 재생하면 각자 어디로 가는지 한눈에 보여요.",
  },
  {
    Demo: DemoAudio,
    title: "음원에 맞추기",
    text: "대형마다 음원을 올리고 박자를 맞춰요. 배속 · 구간 반복 · 카운트다운으로 연습할 수 있어요.",
  },
  {
    Demo: DemoTeam,
    title: "팀과 같이",
    text: "팀 대형은 팀원 모두 같은 화면을 봐요. 편집 권한은 팀에서 정하고, 내 대형은 보기 링크로 공유하거나 팀으로 복사할 수 있어요.",
  },
  {
    Demo: DemoView,
    title: "연습 때 보기",
    text: "무대 전체 보기로 폰에서도 크게 보고, 대형마다 메모를 남겨 같이 확인해요.",
  },
];

/** 소개 (홈의 탭 · 로그인 전 화면): 기능마다 실제처럼 움직이는 작은 시연 */
const FormationAbout = ({ onStart, startLabel = "대형 목록 보기" }) => (
  <div className="fmAbout">
    <div className="fmAbout__hero">
      <FormationMark size={64} />
      <h2 className="fmAbout__name">{SERVICE_NAME}</h2>
      <p className="fmAbout__lead">
        “제 자리 여기에요?” 연습 때마다 듣는 그 질문에 답하는 곳이에요.
        <br />
        팀 대형과 동선을 짜고, 음원에 맞춰 재생하고, 같이 봐요.
      </p>
      <p className="fmAbout__badge">가입 절차 없이 쓰던 계정으로 바로 시작</p>
      <button type="button" className="fmAbout__start" onClick={onStart}>
        {startLabel}
      </button>
      <AppInstall />
    </div>
    <ul className="fmAbout__grid">
      {FEATURES.map(({ Demo, title, text }) => (
        <li key={title} className="fmAbout__item">
          <div className="fmAbout__demo">
            <Demo />
          </div>
          <div className="fmAbout__text">
            <strong>{title}</strong>
            <p>{text}</p>
          </div>
        </li>
      ))}
    </ul>
    <Link className="fmAbout__legal" to="/formation/privacy">
      개인정보 처리방침
    </Link>
  </div>
);

export default FormationAbout;
