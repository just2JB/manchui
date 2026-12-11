import React from "react";
import {
  IoGitBranchOutline,
  IoLinkOutline,
  IoMusicalNotesOutline,
  IoPeopleOutline,
  IoPersonOutline,
  IoPlayOutline,
} from "react-icons/io5";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";

const FEATURES = [
  {
    Icon: IoPeopleOutline,
    title: "대형 짜기",
    text: "무대 위에 인원을 놓고 대형 카드를 순서대로 쌓아요. 프리셋으로 자주 쓰는 대형을 바로 놓을 수 있어요.",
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
    Icon: IoPersonOutline,
    title: "팀 대형 · 내 대형",
    text: "팀 대형은 팀원 모두가 보고, 편집 권한은 팀 설정을 따라요. 내 대형은 나만 편집하는 연습장이에요.",
  },
  {
    Icon: IoLinkOutline,
    title: "복사 · 공유",
    text: "내 대형을 팀으로, 팀 대형을 내 대형으로 복사할 수 있어요. 내 대형은 보기 링크로 공유할 수 있어요.",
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
    <p className="fmAbout__note">만취 동아리 계정으로 쓰고, 팀은 동아리방에서 만들고 관리해요.</p>
  </div>
);

export default FormationAbout;
