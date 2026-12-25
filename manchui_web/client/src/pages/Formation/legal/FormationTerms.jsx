import React from "react";
import LegalDocument from "../../../components/LegalDocument/LegalDocument";
import FormationHeader from "../shell/FormationHeader";
import { SERVICE_NAME } from "../shell/formationBrand";
import { CONTACT_EMAIL, DOCS } from "./formationContact";

const SECTIONS = [
  {
    id: "purpose",
    title: "목적",
    blocks: [
      {
        type: "p",
        text: `이 약관은 ${SERVICE_NAME} 앱과 웹(이하 '서비스')을 쓸 때 운영자와 이용자가 지킬 약속을 정합니다. 서비스를 쓰면 이 약관에 동의한 것으로 봅니다.`,
      },
    ],
  },
  {
    id: "service",
    title: "제공하는 서비스",
    blocks: [
      {
        type: "list",
        items: [
          "춤 대형과 동선을 만들고, 음원에 맞춰 재생하는 편집기",
          "앱에서 연습 영상을 대형과 같이 보거나 음원과 영상을 따로 재생하는 기능",
          "대형과 음원을 클라우드에 저장해 여러 기기에서 이어서 쓰는 기능",
          "보기 링크나 팀으로 대형을 함께 보는 기능",
        ],
      },
      {
        type: "p",
        text: "서비스는 무료입니다. 앱에서 만든 대형은 로그인하지 않아도 기기에 저장해 쓸 수 있고, 클라우드 기능을 쓸 때만 계정이 필요합니다.",
      },
    ],
  },
  {
    id: "account",
    title: "계정",
    blocks: [
      {
        type: "list",
        items: [
          "계정은 카카오 · Google · Apple 로그인으로 만들며, 만 14세 이상만 만들 수 있습니다.",
          "계정은 본인만 쓸 수 있고, 다른 사람에게 빌려주거나 넘길 수 없습니다.",
          "동아리 계정 연동은 선택입니다. 한 계정에 동아리 계정 하나를 연동할 수 있고 언제든 풀 수 있습니다.",
          "다른 사람이 내 계정을 쓰는 것 같으면 로그인에 쓰는 회사의 비밀번호를 바꾸고 바로 알려 주세요.",
        ],
      },
    ],
  },
  {
    id: "content",
    title: "이용자가 만들고 올린 것",
    blocks: [
      {
        type: "p",
        text: "대형, 메모, 음원처럼 이용자가 만들거나 올린 것의 권리는 이용자에게 있습니다. 운영자는 저장, 전송, 공유처럼 이용자가 쓰는 기능을 제공하는 데 필요한 만큼만 다루고, 다른 목적으로 쓰지 않습니다.",
      },
      {
        type: "p",
        text: "음원과 영상은 쓸 권리가 있는 것만 넣어 주세요. 다른 사람에게 공유하거나 공연 등에 쓸 때 필요한 허락은 이용자가 받아야 합니다. 권리를 가진 사람이 요청하면 올린 사람에게 알리고 해당 음원을 지울 수 있습니다.",
      },
    ],
  },
  {
    id: "share",
    title: "공유",
    blocks: [
      {
        type: "list",
        items: [
          "보기 링크를 받은 사람은 로그인한 뒤 그 대형의 내용과 메모, 음원을 볼 수 있습니다.",
          "공유를 끄면 이미 보낸 링크도 열리지 않습니다.",
          "팀 대형은 그 팀에 속한 사람이 함께 봅니다. 편집할 수 있는 사람은 팀에서 정합니다.",
        ],
      },
    ],
  },
  {
    id: "duty",
    title: "하면 안 되는 일",
    blocks: [
      {
        type: "list",
        items: [
          "다른 사람의 계정이나 개인정보를 허락 없이 쓰는 일",
          "남의 저작물을 허락 없이 올리거나 퍼뜨리는 일",
          "법을 어기거나 다른 사람을 괴롭히는 내용을 올리고 공유하는 일",
          "서비스를 망가뜨리거나, 자동화된 방법으로 지나치게 많은 요청을 보내는 일",
        ],
      },
    ],
  },
  {
    id: "storage",
    title: "저장과 보관",
    blocks: [
      {
        type: "list",
        items: [
          "기기에 저장한 대형, 음원, 영상은 앱을 지우면 함께 지워지며 되살릴 수 없습니다.",
          "클라우드에서 지운 대형은 휴지통에 보관하다가 정해 둔 기간이 지나면 완전히 지웁니다.",
          "중요한 대형은 편집 화면의 내보내기로 파일을 따로 보관해 주세요.",
        ],
      },
    ],
  },
  {
    id: "stop",
    title: "서비스의 변경과 중단",
    blocks: [
      {
        type: "p",
        text: "기능은 더해지거나 바뀔 수 있습니다. 점검이나 장애로 잠시 멈출 수 있으며, 미리 알 수 있는 점검은 앞서 알립니다.",
      },
      {
        type: "p",
        text: "서비스를 끝낼 때는 30일 전에 알리고, 그동안 클라우드의 대형을 기기나 파일로 옮길 수 있게 합니다.",
      },
    ],
  },
  {
    id: "limit",
    title: "이용 제한과 탈퇴",
    blocks: [
      {
        type: "p",
        text: "약관을 어기면 이유를 알리고 계정이나 공유 기능의 사용을 제한할 수 있습니다. 급하게 막아야 할 때는 제한한 뒤에 알립니다. 제한에 이의가 있으면 문의 메일로 알려 주세요.",
      },
      {
        type: "p",
        text: "이용자는 언제든 앱과 웹에서 계정을 삭제해 이용을 끝낼 수 있습니다.",
      },
    ],
  },
  {
    id: "liability",
    title: "책임의 범위",
    blocks: [
      {
        type: "p",
        text: "운영자는 서비스를 안정적으로 제공하려고 노력합니다. 다만 무료로 제공하는 서비스이므로, 운영자에게 고의나 중대한 잘못이 없다면 통신 장애, 기기 고장, 이용자의 실수로 생긴 손해는 법이 허용하는 범위에서 책임지지 않습니다.",
      },
      {
        type: "p",
        text: "이용자가 공유한 내용 때문에 이용자나 다른 사람 사이에 생긴 다툼은 당사자가 해결해야 합니다.",
      },
    ],
  },
  {
    id: "change",
    title: "약관이 바뀌면",
    blocks: [
      {
        type: "p",
        text: "약관을 고치면 시행 7일 전에 이 화면에 알립니다. 이용자에게 불리하게 바뀌면 30일 전에 알립니다. 바뀐 약관에 동의하지 않으면 계정을 삭제하고 이용을 끝낼 수 있습니다.",
      },
    ],
  },
  {
    id: "law",
    title: "적용하는 법",
    blocks: [
      {
        type: "p",
        text: "이 약관에는 대한민국 법을 적용합니다. 다툼이 생기면 먼저 서로 협의하고, 해결되지 않으면 민사소송법에서 정한 법원에서 다룹니다.",
      },
    ],
  },
  {
    id: "contact",
    title: "문의",
    blocks: [{ type: "list", items: [{ label: "문의 메일", text: CONTACT_EMAIL }] }],
  },
];

/** 대형 서비스의 이용약관 (/formation/terms). 앱의 설정에서도 이 주소를 연다 */
const FormationTerms = () => (
  <>
    <FormationHeader />
    <LegalDocument
      brand={SERVICE_NAME}
      home={{ to: "/formation/about", label: "서비스 소개" }}
      title="이용약관"
      effectiveDate="2026년 12월 25일"
      summary={[
        { title: "무료", text: "앱과 웹을 무료로 씁니다." },
        { title: "만든 것은 이용자의 것", text: "대형과 메모의 권리는 이용자에게 있습니다." },
        { title: "음원은 쓸 권리가 있는 것만", text: "공유하거나 공연에 쓸 때의 허락은 이용자가 받습니다." },
      ]}
      sections={SECTIONS}
      otherDoc={DOCS.privacy}
    />
  </>
);

export default FormationTerms;
