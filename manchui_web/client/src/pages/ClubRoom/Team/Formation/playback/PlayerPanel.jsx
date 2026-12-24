import React from "react";
import {
  IoArrowForwardCircleOutline,
  IoClose,
  IoCubeOutline,
  IoDownloadOutline,
  IoLayersOutline,
  IoMusicalNotes,
  IoPulseOutline,
  IoShareOutline,
  IoSwapHorizontalOutline,
  IoSwapVerticalOutline,
} from "react-icons/io5";
import { useBpmNow } from "../beat/useBpmNow";
import { RATE_PRESETS, formatRate, formatTime } from "../model/formationModel";
import PlaybackSettings from "./PlaybackSettings";

/** 동그란 아이콘 + 이름 + 지금 값 */
const PlayerTile = ({ icon: Icon, label, value, on = false, pressed, onClick }) => (
  <button type="button" className={`fmPTile${on ? " fmPTile--on" : ""}`} aria-pressed={pressed} onClick={onClick}>
    <span className="fmPTile__icon">
      <Icon aria-hidden />
    </span>
    <span className="fmPTile__label">{label}</span>
    {value ? <span className="fmPTile__value">{value}</span> : null}
  </button>
);

/** 보기 타일 다섯 개. PC 는 오른쪽 칸 맨 위, 폰 가로는 무대 아래. view: { flipped, mirrored, view3d, ghost, next } 마다 [켜짐, 바꾸기] */
export const ViewTiles = ({ view }) => {
  const tile = (key, icon, label, words = ["꺼짐", "켜짐"]) => {
    const [on, onToggle] = view[key];
    return <PlayerTile icon={icon} label={label} value={words[on ? 1 : 0]} on={on} pressed={on} onClick={onToggle} />;
  };
  return (
    <div className="fmPTiles">
      {tile("flipped", IoSwapVerticalOutline, "관객 방향", ["아래", "위"])}
      {tile("mirrored", IoSwapHorizontalOutline, "좌우 반전")}
      {tile("view3d", IoCubeOutline, "3D 보기")}
      {tile("ghost", IoLayersOutline, "이전 대형")}
      {tile("next", IoArrowForwardCircleOutline, "다음 대형")}
    </div>
  );
};

/** 박자 카운트: 재생 위치의 템포 */
const BeatTile = ({ beat }) => {
  const bpm = useBpmNow(beat.time, beat.grid);
  return (
    <PlayerTile
      icon={IoPulseOutline}
      label="박자 카운트"
      value={bpm ? `${bpm} BPM` : "설정"}
      on={Boolean(beat.enabled && bpm)}
      onClick={beat.onOpen}
    />
  );
};

/** PC · 패드 재생 모드 오른쪽 칸: 연습하며 자주 바꾸는 설정을 펼쳐 둔다 */
const PlayerPanel = ({ view, settings, hasAudio, canEdit, onOpenAudio, onExport, onDownload }) => {
  const { rate, onRate, loop, onLoopPoint, onLoopToggle, onLoopClear, beat } = settings;
  const loopReady = loop.start != null && loop.end != null;
  const loopOn = loop.on && loopReady;
  return (
    <section className="fmPlayer__settings" aria-label="설정">
      <h2 className="fmSide__title">보기</h2>
      <ViewTiles view={view} />

      <h2 className="fmSide__title">배속 · {formatRate(rate)}</h2>
      <div className="fmChips">
        {RATE_PRESETS.map((value) => (
          <button
            key={value}
            type="button"
            className={`fmChip${rate === value ? " fmChip--on" : ""}`}
            aria-pressed={rate === value}
            onClick={() => onRate(value)}
          >
            {formatRate(value)}
          </button>
        ))}
      </div>

      <div className="fmSide__head">
        <h2 className="fmSide__title">구간 반복</h2>
        <button
          type="button"
          className={`fmSide__toggle${loopOn ? " fmSide__toggle--on" : ""}`}
          aria-pressed={loopOn}
          aria-label="구간 반복"
          disabled={!loopReady}
          onClick={() => onLoopToggle(!loop.on)}
        >
          {loopOn ? "켜짐" : "꺼짐"}
        </button>
      </div>
      <div className="fmLoopPoints">
        <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("start")}>
          <span>시작</span>
          <strong>{loop.start != null ? formatTime(loop.start) : "—"}</strong>
        </button>
        <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("end")}>
          <span>끝</span>
          <strong>{loop.end != null ? formatTime(loop.end) : "—"}</strong>
        </button>
        {loop.start != null || loop.end != null ? (
          <button type="button" className="fmIconBtn" onClick={onLoopClear} aria-label="반복 구간 지우기" title="지우기">
            <IoClose aria-hidden />
          </button>
        ) : null}
      </div>

      <PlaybackSettings {...settings} only="count" />

      <h2 className="fmSide__title">박자 · 음원</h2>
      <div className="fmPTiles">
        <BeatTile beat={beat} />
        <PlayerTile
          icon={IoMusicalNotes}
          label="음원"
          value={hasAudio ? "연결됨" : canEdit ? "연결하기" : "없음"}
          on={hasAudio}
          onClick={onOpenAudio}
        />
      </div>

      <h2 className="fmSide__title">더 보기</h2>
      <div className="fmPTiles">
        <PlayerTile icon={IoShareOutline} label="내보내기" onClick={onExport} />
        {hasAudio ? <PlayerTile icon={IoDownloadOutline} label="음원 받기" onClick={onDownload} /> : null}
      </div>
    </section>
  );
};

export default PlayerPanel;
