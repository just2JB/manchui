import { k } from "../../ClubRoom/Team/Formation/model/i18n.js";
import { SERVICE_NAME } from "../shell/formationBrand.js";

/** 문의 메일. 개인정보 처리방침 · 이용약관 · 계정 삭제 안내에 적는다 */
export const CONTACT_EMAIL = "jb040222@naver.com";

/** 문서끼리 오가는 링크 */
export const DOCS = {
  privacy: { to: "/formation/privacy", label: k("개인정보 처리방침") },
  terms: { to: "/formation/terms", label: k("이용약관") },
};

/** 문서 화면의 맨 위 이름과 맨 아래 돌아가는 링크 (LegalDocument) */
export const FRAME = { brand: SERVICE_NAME, home: { to: "/formation/about", label: k("서비스 소개") } };
