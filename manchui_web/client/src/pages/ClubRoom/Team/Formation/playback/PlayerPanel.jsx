import React, { useState } from "react";
import {
  IoArrowForwardCircleOutline,
  IoClose,
  IoCubeOutline,
  IoDownloadOutline,
  IoHeadsetOutline,
  IoLayersOutline,
  IoMusicalNotes,
  IoPulseOutline,
  IoShareOutline,
  IoSwapHorizontalOutline,
  IoSwapVerticalOutline,
} from "react-icons/io5";
import { useBpmNow } from "../beat/useBpmNow";
import { RATE_PRESETS, formatRate, formatTime } from "../model/formationModel";
import { syncMark } from "../model/soundSync";
import PlaybackSettings from "./PlaybackSettings";
import SyncDetail from "./SyncDetail";
import { t } from "../model/i18n";

/** 동그란 아이콘 + 이름 + 지금 값. open: 아래에 설정을 펼치는 타일이면 펼쳤는지 */
const PlayerTile = ({ icon: Icon, label, value, on = false, open, pressed, onClick }) => (
  <button
    type="button"
    className={`fmPTile${on ? " fmPTile--on" : ""}${open ? " fmPTile--open" : ""}`}
    aria-pressed={pressed}
    aria-expanded={open}
    onClick={onClick}
  >
    <span className="fmPTile__icon">
      <Icon aria-hidden />
    </span>
    <span className="fmPTile__label">{label}</span>
    {value ? <span className="fmPTile__value">{value}</span> : null}
  </button>
);

/** 보기 타일 다섯 개. PC 는 오른쪽 칸 맨 위, 폰 가로는 무대 아래. view: useViewOptions 의 값 */
export const ViewTiles = ({ view }) => {
  const tile = (key, icon, label, words = [t("꺼짐"), t("켜짐")]) => {
    const on = view[key];
    return (
      <PlayerTile icon={icon} label={label} value={words[on ? 1 : 0]} on={on} pressed={on} onClick={view.toggle[key]} />
    );
  };
  return (
    <div className="fmPTiles">
      {tile("flipped", IoSwapVerticalOutline, t("관객 방향"), [t("아래"), t("위")])}
      {tile("mirrored", IoSwapHorizontalOutline, t("좌우 반전"))}
      {tile("view3d", IoCubeOutline, t("3D 보기"))}
      {tile("ghost", IoLayersOutline, t("이전 대형#보기"))}
      {tile("next", IoArrowForwardCircleOutline, t("다음 대형#보기"))}
    </div>
  );
};

/** 박자 카운트: 재생 위치의 템포 */
const BeatTile = ({ beat }) => {
  const bpm = useBpmNow(beat.time, beat.grid);
  return (
    <PlayerTile
      icon={IoPulseOutline}
      label={t("박자 카운트")}
      value={bpm ? `${bpm} BPM` : t("설정#하기")}
      on={Boolean(beat.enabled && bpm)}
      onClick={beat.onOpen}
    />
  );
};

/** PC · 패드 재생 모드 오른쪽 칸: 연습하며 자주 바꾸는 설정을 펼쳐 둔다 */
const PlayerPanel = ({ view, settings, hasAudio, canEdit, onOpenAudio, onExport, onDownload }) => {
  const { rate, onRate, loop, onLoopPoint, onLoopToggle, onLoopClear, soundSync, onSoundSync, beat } = settings;
  const [syncOpen, setSyncOpen] = useState(false);
  const loopReady = loop.start != null && loop.end != null;
  const loopOn = loop.on && loopReady;
  return (
    <section className="fmPlayer__settings" aria-label={t("설정")}>
      <h2 className="fmSide__title">{t("보기")}</h2>
      <ViewTiles view={view} />

      <h2 className="fmSide__title">{t("배속 · {rate}", { rate: formatRate(rate) })}</h2>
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
        <h2 className="fmSide__title">{t("구간 반복")}</h2>
        <button
          type="button"
          className={`fmSide__toggle${loopOn ? " fmSide__toggle--on" : ""}`}
          aria-pressed={loopOn}
          aria-label={t("구간 반복")}
          disabled={!loopReady}
          onClick={() => onLoopToggle(!loop.on)}
        >
          {loopOn ? t("켜짐") : t("꺼짐")}
        </button>
      </div>
      <div className="fmLoopPoints">
        <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("start")}>
          <span>{t("시작")}</span>
          <strong>{loop.start != null ? formatTime(loop.start) : "—"}</strong>
        </button>
        <button type="button" className="fmLoopPoints__btn" onClick={() => onLoopPoint("end")}>
          <span>{t("끝")}</span>
          <strong>{loop.end != null ? formatTime(loop.end) : "—"}</strong>
        </button>
        {loop.start != null || loop.end != null ? (
          <button type="button" className="fmIconBtn" onClick={onLoopClear} aria-label={t("반복 구간 지우기")} title={t("지우기")}>
            <IoClose aria-hidden />
          </button>
        ) : null}
      </div>

      <PlaybackSettings {...settings} only="count" />

      <h2 className="fmSide__title">{t("박자 · 음원")}</h2>
      <div className="fmPTiles">
        <BeatTile beat={beat} />
        <PlayerTile
          icon={IoHeadsetOutline}
          label={t("소리 싱크")}
          value={syncMark(soundSync)}
          on={soundSync !== 0}
          open={syncOpen}
          onClick={() => setSyncOpen((open) => !open)}
        />
        <PlayerTile
          icon={IoMusicalNotes}
          label={t("음원")}
          value={hasAudio ? t("연결됨") : canEdit ? t("연결하기") : t("없음")}
          on={hasAudio}
          onClick={onOpenAudio}
        />
      </div>
      {syncOpen ? <SyncDetail ms={soundSync} onChange={onSoundSync} /> : null}

      <h2 className="fmSide__title">{t("더 보기")}</h2>
      <div className="fmPTiles">
        <PlayerTile icon={IoShareOutline} label={t("내보내기")} onClick={onExport} />
        {hasAudio ? <PlayerTile icon={IoDownloadOutline} label={t("음원 받기")} onClick={onDownload} /> : null}
      </div>
    </section>
  );
};

export default PlayerPanel;
