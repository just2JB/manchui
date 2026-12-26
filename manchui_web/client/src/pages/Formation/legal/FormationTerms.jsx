import React from "react";
import LegalDocument from "../../../components/LegalDocument/LegalDocument";
import { lang } from "../../ClubRoom/Team/Formation/model/i18n";
import FormationHeader from "../shell/FormationHeader";
import { terms as en } from "./en/terms";
import { DOCS, FRAME } from "./formationContact";
import { terms as ko } from "./ko/terms";

const TEXTS = { ko, en };

/** 대형 서비스의 이용약관 (/formation/terms). 앱의 설정에서도 이 주소를 연다 */
const FormationTerms = () => (
  <>
    <FormationHeader />
    <LegalDocument {...FRAME} {...TEXTS[lang()]} otherDoc={DOCS.privacy} />
  </>
);

export default FormationTerms;
