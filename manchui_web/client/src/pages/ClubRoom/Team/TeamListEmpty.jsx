import React from "react";
import { IoAdd } from "react-icons/io5";
import { useShineCard } from "../useShineCard";
import "./TeamListCard.css";

/** 팀이 없을 때: 팀 카드와 같은 모양. 카드 전체가 만들기 버튼이다 */
const TeamListEmpty = ({ onCreate }) => {
  const { ref, handlers } = useShineCard();

  return (
    <div className="teamPage__list teamPage__list--tiles">
      <button ref={ref} type="button" className="teamTile teamTile--empty" data-spot="team-new" onClick={onCreate} {...handlers}>
        <span className="teamTile__glare" aria-hidden="true" />
        <span className="teamTile__meta">아직 가입한 팀이 없어요</span>
        <span className="teamTile__name">팀 만들기</span>
        <IoAdd className="teamTile__add" aria-hidden />
      </button>
    </div>
  );
};

export default TeamListEmpty;
