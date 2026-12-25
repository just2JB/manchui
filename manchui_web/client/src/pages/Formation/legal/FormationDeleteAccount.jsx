import React from "react";
import { Link } from "react-router-dom";
import LegalDocument from "../../../components/LegalDocument/LegalDocument";
import { useAuth } from "../../../context/AuthContext";
import FormationHeader from "../shell/FormationHeader";
import { SERVICE_NAME } from "../shell/formationBrand";
import { CONTACT_EMAIL, DOCS } from "./formationContact";
import { useAccountActions } from "../shell/useAccountActions";

const PATH = "/formation/delete-account";

/** 서버 utils/formationAccounts.js 의 deleteAccount 가 실제로 지우는 것 기준 */
const SECTIONS = [
  {
    id: "how",
    title: "지우는 방법",
    blocks: [
      {
        type: "list",
        items: [
          { label: "앱", text: "설정 › 계정 삭제" },
          { label: "웹", text: "로그인한 뒤 이 화면의 계정 삭제 버튼, 또는 오른쪽 위 내 계정 › 계정 삭제" },
          {
            label: "로그인할 수 없을 때",
            text: `로그인에 쓰던 이메일을 적어 ${CONTACT_EMAIL}으로 보내 주세요. 본인인지 확인하고 지웁니다.`,
          },
        ],
      },
    ],
  },
  {
    id: "gone",
    title: "바로 지우는 것",
    blocks: [
      {
        type: "list",
        items: [
          "계정 정보: 로그인한 회사의 회원번호, 이름, 이메일, 모든 기기의 로그인",
          "내 대형: 휴지통에 있는 것과 이전 저장 기록까지",
          "내 대형에 올린 음원과 보기 링크",
        ],
      },
      { type: "p", text: "지운 것은 되살릴 수 없습니다." },
    ],
  },
  {
    id: "kept",
    title: "남는 것",
    blocks: [
      {
        type: "list",
        items: [
          { label: "기기에 저장한 것", text: "앱에서 만든 대형, 음원, 영상은 기기에만 있어 그대로 남습니다. 앱을 지우면 함께 지워집니다." },
          { label: "팀 대형", text: "팀이 함께 쓰는 것이라 팀에 남습니다." },
          { label: "연동한 동아리 계정", text: "연동만 풀리고, 그 계정과 그 계정으로 만든 대형은 그대로 있습니다." },
          { label: "접속 기록", text: "서버 운영 회사가 남기는 기록은 그 회사가 정한 기간이 지나면 지워집니다." },
        ],
      },
    ],
  },
  {
    id: "part",
    title: "계정은 두고 일부만 지우기",
    blocks: [
      {
        type: "list",
        items: [
          { label: "대형 하나", text: "목록에서 삭제한 뒤 휴지통에서 완전 삭제를 누르면 음원까지 지워집니다." },
          { label: "동아리 계정 연동", text: "앱의 설정이나 웹의 내 계정에서 풀 수 있습니다." },
        ],
      },
    ],
  },
];

/** 계정 삭제 안내 (/formation/delete-account). 스토어에 적는 주소라 로그인하지 않아도 열린다 */
const FormationDeleteAccount = () => {
  const { user, sessionReady } = useAuth();
  const { remove } = useAccountActions();
  return (
    <>
      <FormationHeader />
      <LegalDocument
        brand={SERVICE_NAME}
        home={{ to: "/formation/about", label: "서비스 소개" }}
        title="계정 삭제"
        intro={`${SERVICE_NAME} 앱과 웹에서 쓰는 계정과, 그 계정으로 클라우드에 저장한 내용을 지웁니다.`}
        action={
          user?.account ? (
            <button
              type="button"
              className="legalDoc__action legalDoc__action--danger"
              data-jelly="chip"
              onClick={() => void remove()}
            >
              계정 삭제
            </button>
          ) : sessionReady ? (
            <Link
              className="legalDoc__action"
              data-jelly="chip"
              to={`/formation/login?from=${encodeURIComponent(PATH)}`}
              state={{ stay: true }}
            >
              로그인하고 삭제
            </Link>
          ) : null
        }
        sections={SECTIONS}
        otherDoc={DOCS.privacy}
      />
    </>
  );
};

export default FormationDeleteAccount;
