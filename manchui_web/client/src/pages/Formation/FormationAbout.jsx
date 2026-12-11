import React from "react";
import {
  IoGitBranchOutline,
  IoGridOutline,
  IoHappyOutline,
  IoMusicalNotesOutline,
  IoPeopleOutline,
  IoPlayOutline,
} from "react-icons/io5";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";

const FEATURES = [
  {
    Icon: IoPeopleOutline,
    title: "대형 짜기",
    text: "무대 위에 인원을 놓고 대형 카드를 순서대로 쌓아요. 이름 · 색으로 누가 누군지 바로 보여요.",
  },
  {
    Icon: IoGitBranchOutline,
    title: "동선 재생",
    text: "카드와 카드 사이 이동을 곡선 동선으로 보여 줘요. 재생하면 각자 어디로 가는지 한눈에 보여요.",
  },
  {
    Icon: IoMusicalNotesOutline,
    title: "음원에 맞추기",
    text: "대형마다 음원을 올리고 박자를 맞춰요. 배속 · 구간 반복 · 카운트다운으로 연습할 수 있어요.",
  },
  {
    Icon: IoPlayOutline,
    title: "연습 때 보기",
    text: "무대 전체 보기로 폰에서도 크게 보고, 대형마다 메모를 남겨 같이 확인해요.",
  },
  {
    Icon: IoGridOutline,
    title: "템플릿",
    text: "줄 · V · 사선 · 원 같은 자주 쓰는 대형을 인원수에 맞춰 한 번에 놓고, 간격도 바로 조절해요.",
  },
  {
    Icon: IoHappyOutline,
    title: "만취 부원이라면 누구나",
    text: "동아리 계정으로 로그인만 하면 바로 써요. 팀이 없어도 나만의 대형부터 만들어 볼 수 있어요.",
  },
];

/** 소개 탭: 서비스가 뭘 하는지 */
const FormationAbout = ({ onStart }) => (
  <div className="fmAbout">
    <div className="fmAbout__hero">
      <FormationMark size={64} />
      <h2 className="fmAbout__name">{SERVICE_NAME}</h2>
      <p className="fmAbout__lead">
        “제 자리 여기에요?” 연습 때마다 듣는 그 질문에 답하는 곳이에요.
        <br />
        팀 대형과 동선을 짜고, 음원에 맞춰 재생하고, 같이 봐요.
      </p>
      <button type="button" className="fmAbout__start" onClick={onStart}>
        대형 목록 보기
      </button>
    </div>
    <ul className="fmAbout__grid">
      {FEATURES.map(({ Icon, title, text }) => (
        <li key={title} className="fmAbout__item">
          <span className="fmAbout__icon" aria-hidden="true">
            <Icon />
          </span>
          <strong>{title}</strong>
          <p>{text}</p>
        </li>
      ))}
    </ul>
  </div>
);

export default FormationAbout;
