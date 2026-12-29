import { useNavigate } from "react-router-dom";
import { createPersonalChoreography } from "../../../api/choreographyApi";
import { uniqueTitle } from "../../ClubRoom/Team/Formation/model/choreoList";
import { createInitialDoc } from "../../ClubRoom/Team/Formation/model/formationModel";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { startPractice } from "./helper";

/**
 * 연습할 대형을 하나 만들어 연다. 끝나면 그 대형을 이어서 고칠 수 있다.
 * create: useChoreoActions 의 것 · list: 내 대형 목록 (이름이 겹치지 않게)
 */
export function useStartPractice(create, list) {
  const nav = useNavigate();
  return () => {
    const people = Array.from({ length: 4 }, () => ({}));
    const make = () => createPersonalChoreography(createInitialDoc(uniqueTitle(t("연습"), list), people));
    return create("create", make, ({ _id }) => {
      startPractice(_id);
      nav(`/formation/me/${_id}?mode=edit`, { state: { back: "/formation" } });
    });
  };
}
