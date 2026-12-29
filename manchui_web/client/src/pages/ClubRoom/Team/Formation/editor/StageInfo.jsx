import React, { useRef, useState } from "react";
import { IoPencil } from "react-icons/io5";
import LiveBeat from "../beat/LiveBeat";
import FocusOverlay from "./FocusOverlay";
import { NAME_MAX } from "../model/formationModel";
import { t } from "../model/i18n";

/* 무대 위에 겹쳐 보이는 것들 */

const NameIndex = ({ index, count }) => (
  <span className="fmPlayer__nameIdx">
    {index + 1}
    <small> / {count}</small>
  </span>
);

/**
 * 지금 대형의 번호와 이름. 이동 중에도 도착할 대형 이름을 바로 보여 주고, 이동 중인 것은 작은 표시로.
 * onRename(id, name): 있으면(편집 모드) 눌러서 이름을 바꾼다
 */
export const NowName = ({ now, onRename }) => {
  /** 이름을 적고 있는 대형. 그 사이 재생이 다음 대형으로 넘어가도 연 대형의 것을 바꾼다 */
  const [writing, setWriting] = useState(null);
  if (writing && onRename) return <NameField {...writing} count={now.count} onRename={onRename} onClose={() => setWriting(null)} />;
  const inside = (
    <>
      <NameIndex index={now.index} count={now.count} />
      <strong key={now.label} className="fmPlayer__nameText">
        {now.label}
      </strong>
      {onRename ? <IoPencil className="fmPlayer__namePen" aria-hidden /> : null}
      {now.moving ? <span className="fmMovingTag">{t("이동 중")}</span> : null}
    </>
  );
  if (!onRename) {
    return (
      <span className="fmPlayer__namePill" aria-live="polite">
        {inside}
      </span>
    );
  }
  const { id, name } = now.formation;
  return (
    <button
      type="button"
      className="fmPlayer__namePill fmPlayer__namePill--button"
      data-spot="formation-name"
      onClick={() => setWriting({ id, name, index: now.index })}
      aria-label={`${now.index + 1} / ${now.count} ${now.label}, ${t("대형 이름 바꾸기")}`}
      title={t("대형 이름 바꾸기")}
    >
      {inside}
    </button>
  );
};

/** 알약 안에서 이름 적기. Enter · 다른 곳 누르기로 바꾸고, Esc 로 그만둔다. 비우면 번호로 부른다 */
const NameField = ({ id, name, index, count, onRename, onClose }) => {
  // 닫히면서 초점을 잃을 때 한 번 더 저장하지 않게
  const doneRef = useRef(false);
  const finish = (value) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (value !== name) onRename(id, value);
    onClose();
  };
  return (
    <span className="fmPlayer__namePill fmPlayer__namePill--write">
      <NameIndex index={index} count={count} />
      <input
        autoFocus
        className="fmPlayer__nameInput"
        defaultValue={name}
        placeholder={t("대형 {n}", { n: index + 1 })}
        maxLength={NAME_MAX}
        enterKeyHint="done"
        aria-label={t("대형 이름")}
        onFocus={(event) => event.target.select()}
        onBlur={(event) => finish(event.target.value.trim())}
        onKeyDown={(event) => {
          // 한글을 짓는 중의 Enter 는 글자를 마치는 것이다
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") finish(event.target.value.trim());
          if (event.key === "Escape") finish(name);
        }}
      />
    </span>
  );
};

/** 지금 대형의 메모. low: 좁은 화면에서 카운트 자리 아래로 (숫자가 나올 때마다 오르내리지 않게 켜 뒀는지로 정한다) */
export const NowNote = ({ now, low }) =>
  now.note ? (
    <p key={now.formation.id} className={`fmStageNote${low ? " fmStageNote--low" : ""}`} aria-live="polite">
      {now.note}
    </p>
  ) : null;

/** 전체 보기의 이름 · 재생 조절, 오른쪽 위 박자 카운트, 가운데 시작 카운트 */
export const StageStatus = ({ now, play, beat, focused }) => (
  <>
    {focused ? <FocusOverlay now={now} play={play} /> : null}
    <LiveBeat
      time={play.time}
      grid={beat.countGrid}
      variant={beat.display}
      enabled={beat.enabled}
      marked={beat.clicking}
      onOpen={beat.props.onOpen}
    />
    {play.counting ? (
      <div className="fmCountdown" role="status" aria-live="assertive">
        <span key={play.countdown} className="fmCountdown__num">
          {play.countdown}
        </span>
      </div>
    ) : null}
  </>
);
