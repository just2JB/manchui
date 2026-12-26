import React from "react";
import LegalDocument from "../../../components/LegalDocument/LegalDocument";
import { lang } from "../../ClubRoom/Team/Formation/model/i18n";
import FormationHeader from "../shell/FormationHeader";
import { privacy as en } from "./en/privacy";
import { DOCS, FRAME } from "./formationContact";
import { privacy as ko } from "./ko/privacy";

const TEXTS = { ko, en };

/** 대형 서비스의 개인정보 처리방침 (/formation/privacy). 앱과 스토어에서도 이 주소를 연다 */
const FormationPrivacy = () => (
  <>
    <FormationHeader />
    <LegalDocument {...FRAME} {...TEXTS[lang()]} otherDoc={DOCS.terms} />
  </>
);

export default FormationPrivacy;
