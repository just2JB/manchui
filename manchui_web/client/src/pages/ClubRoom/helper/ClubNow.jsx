import React, { useState } from "react";
import { IoCheckmark, IoPlay } from "react-icons/io5";
import { Found } from "../../Formation/helper/AskPanel";
import { showClip } from "../../Formation/helper/helper";
import { isTeamLeader } from "../Team/teamUtils";
import { topicOf } from "./clubTopics";
import { useClubTeam, useLeadTeam, usePageTeam, usePlan } from "./useClubTeam";

/** 물어보는 창의 맨 위: 이 팀에서 지금 할 차례. 할 것이 없으면 비운다 */
export const ClubNow = () => {
  const here = usePageTeam();
  const { userId, team } = useClubTeam(here);
  const { plan } = usePlan(team, userId);
  const go = useLeadTeam();
  // 어느 팀의 일정 종합인지 모를 때 다른 팀의 차례를 내밀지 않는다
  if (here === "" || !plan?.now?.can) return null;
  const { now, at, steps } = plan;
  // 팀원에게는 내가 답할 차례만 알린다
  if (!isTeamLeader(team, userId) && now.topic !== "answer") return null;
  return (
    <div className="fmFound clNow">
      <button type="button" className="fmFound__main" data-jelly="wide" onClick={() => go(now.topic, team)}>
        <span className="fmFound__what">
          <span className="fmFound__path">
            {team.name} · 연습 잡기 {at + 1}/{steps.length}
          </span>
          <strong>{now.name}</strong>
          <span className="fmFound__say">{now.note}</span>
        </span>
        <span className="fmFound__show">위치 보기</span>
      </button>
    </div>
  );
};

/** "연습 일정 잡기"의 답: 네 단계와 지금 할 차례. 단계를 누르면 그 버튼까지 안내한다 */
export const PlanAnswer = ({ topic }) => {
  const [picked, setPicked] = useState(null);
  const here = usePageTeam();
  const { userId, teams, team, loaded, retry: retryTeams } = useClubTeam(picked ?? here);
  const { plan, retry: retryPlan } = usePlan(team, userId);
  const go = useLeadTeam();
  const retry = retryTeams ?? retryPlan;
  if (loaded && !team) {
    return (
      <>
        <p className="fmAsk__note">연습을 잡으려면 팀이 있어야 해요</p>
        <Found topic={topicOf("team-new")} />
        <Found topic={topicOf("join")} />
      </>
    );
  }
  return (
    <div className="clPlan">
      <div className="clPlan__head">
        <strong>{topic.name}</strong>
        <button type="button" className="fmFound__clip" data-jelly="icon" onClick={() => showClip(topic.clip)} aria-label="사용법 영상" title="사용법 영상">
          <IoPlay aria-hidden />
        </button>
      </div>
      {teams.length > 1 ? (
        <div className="clPlan__teams" role="radiogroup" aria-label="팀">
          {teams.map((one) => (
            <button
              key={one._id}
              type="button"
              role="radio"
              aria-checked={one === team}
              className="fmAsk__tip clPlan__team"
              data-jelly="chip"
              onClick={() => setPicked(String(one._id))}
            >
              {one.name}
            </button>
          ))}
        </div>
      ) : null}
      {retry ? (
        <p className="fmAsk__note clPlan__fail" role="status">
          연습 일정을 불러오지 못했어요
          <button type="button" className="fmAsk__tip" data-jelly="chip" onClick={retry}>
            다시 시도
          </button>
        </p>
      ) : null}
      <ol className="clPlan__steps" aria-busy={plan == null && !retry} hidden={retry != null}>
        {(plan?.steps ?? []).map((step, i) => {
          const on = i === plan.at;
          return (
            <li key={step.id}>
              <button
                type="button"
                className={`clPlan__step${on ? " clPlan__step--on" : ""}${step.done ? " clPlan__step--done" : ""}`}
                data-jelly="wide"
                disabled={!step.can}
                aria-current={on ? "step" : undefined}
                onClick={() => go(step.topic, team)}
              >
                <span className="fmClip__no">{step.done ? <IoCheckmark aria-label="끝남" /> : i + 1}</span>
                <span className="clPlan__what">
                  <strong>{step.name}</strong>
                  <span>{step.can || step.done || isTeamLeader(team, userId) ? step.note : "곡장 · 부곡장이 할 일"}</span>
                </span>
                {on && step.can ? <span className="fmFound__show">위치 보기</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
      {plan && !plan.now ? <p className="fmAsk__note">잡은 연습의 장소까지 다 정했어요</p> : null}
    </div>
  );
};
