import React, { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IoClose,
  IoCloudUploadOutline,
  IoMusicalNotes,
  IoOptionsOutline,
  IoPause,
  IoPlay,
  IoPlaySkipBack,
  IoRepeat,
  IoStopwatchOutline,
} from "react-icons/io5";
import { fetchTeamAudios, uploadTeamAudio } from "../../../../api/assetsApi";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import {
  COUNTDOWN_OPTIONS,
  RATE_MAX,
  RATE_MIN,
  RATE_PRESETS,
  RATE_STEP,
  formatRate,
  formatTime,
} from "./formationModel";

const audioListKey = (teamId) => [...clubKeys.team(teamId), "audios"];


/**
 * 재생 · 시간 · 재생 설정(배속 · 반복 구간 · 카운트다운) · 음원 연결.
 * 재생 설정은 연습용이라 보기 전용 팀원도 쓸 수 있고, 음원 바꾸기만 편집 권한이 필요하다.
 */
const AudioBar = ({
  teamId,
  canEdit,
  assetId,
  audioStatus,
  playing,
  counting,
  onTogglePlay,
  onRewind,
  timeMs,
  durationMs,
  onChangeAsset,
  rate,
  onRate,
  loop,
  onLoopPoint,
  onLoopToggle,
  onLoopClear,
  countdownSec,
  onCountdownSec,
}) => {
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(null); // 0~1
  const fileRef = useRef(null);
  const boxRef = useRef(null);

  const listQuery = useQuery({
    queryKey: audioListKey(teamId),
    queryFn: () => fetchTeamAudios(teamId),
    staleTime: 30_000,
    enabled: Boolean(teamId),
  });
  const assets = listQuery.data?.assets ?? [];
  const storageReady = listQuery.data?.storageReady !== false;
  const current = assets.find((a) => a._id === assetId);
  const currentLabel = current ? current.title || current.originalName : assetId ? "음원" : null;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(0);
    try {
      const asset = await uploadTeamAudio({
        teamId,
        file,
        title: file.name.replace(/\.[^.]+$/, ""),
        onProgress: setUploading,
      });
      await queryClient.invalidateQueries({ queryKey: audioListKey(teamId) });
      onChangeAsset(asset._id);
    } catch (error) {
      await modal(error.response?.data?.message ?? "음원을 올리지 못했어요.");
    } finally {
      setUploading(null);
    }
  };

  const statusText =
    audioStatus === "loading" ? "불러오는 중…" : audioStatus === "error" ? "음원을 불러오지 못했어요" : null;
  const loopReady = loop.start != null && loop.end != null;

  return (
    <div className="fmAudio">
      <span className="fmAudio__time">
        {formatTime(timeMs)} <span>/ {formatTime(durationMs)}</span>
      </span>

      <div className="fmAudio__controls">
        <button
          type="button"
          className="fmAudio__rewind"
          onClick={onRewind}
          disabled={timeMs <= 0 && !playing && !counting}
          aria-label="처음으로"
          title="처음으로 (Home)"
        >
          <IoPlaySkipBack aria-hidden />
        </button>
        <button
          type="button"
          className={`fmAudio__play${counting ? " fmAudio__play--counting" : ""}`}
          onClick={onTogglePlay}
          aria-label={playing ? "일시정지" : counting ? "카운트 취소" : "재생"}
          title={playing ? "일시정지 (Space)" : counting ? "카운트 취소 (Space)" : "재생 (Space)"}
        >
          {playing || counting ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
        </button>
        {/* 재생 버튼이 정확히 가운데 오도록 처음으로 버튼만큼 비워 둔다 */}
        <span className="fmAudio__rewind fmAudio__spacer" aria-hidden="true" />
      </div>

      <div className="fmAudio__pick" ref={boxRef}>
        <button
          type="button"
          className={`fmAudio__track${assetId ? " fmAudio__track--on" : ""}`}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title="재생 설정 (음원 · 배속 · 반복 구간 · 카운트다운)"
          aria-label="재생 설정 열기"
        >
          <IoMusicalNotes aria-hidden />
          <span className="fmAudio__trackName">
            {statusText ?? currentLabel ?? (canEdit ? "음원 연결" : "음원 없음")}
          </span>
          {rate !== 1 ? <span className="fmAudio__chip">{formatRate(rate)}</span> : null}
          {loop.on && loopReady ? (
            <span className="fmAudio__chip" aria-label="구간 반복 중">
              <IoRepeat aria-hidden />
            </span>
          ) : null}
          {countdownSec > 0 ? (
            <span className="fmAudio__chip" aria-label={`${countdownSec}초 카운트`}>
              <IoStopwatchOutline aria-hidden />
              {countdownSec}
            </span>
          ) : null}
          {/* 눌러서 배속·반복·카운트를 바꿀 수 있다는 표시 */}
          <span className="fmAudio__gear" aria-hidden="true">
            <IoOptionsOutline />
          </span>
        </button>

        {open ? (
          <div className="fmAudio__menu" role="dialog" aria-label="재생 설정">
            <section className="fmAudio__section">
              <div className="fmAudio__rowHead">
                <p className="fmAudio__menuTitle">배속</p>
                <strong className="fmRate__value">{formatRate(rate)}</strong>
              </div>
              <div className="fmRate">
                <input
                  type="range"
                  className="fmRate__slider"
                  min={RATE_MIN}
                  max={RATE_MAX}
                  step={RATE_STEP}
                  value={rate}
                  list="fm-rate-marks"
                  onChange={(e) => onRate(e.target.value)}
                  aria-label="배속"
                  aria-valuetext={formatRate(rate)}
                />
                {/* 1배 등 자주 쓰는 값에 눈금 */}
                <datalist id="fm-rate-marks">
                  {RATE_PRESETS.map((value) => (
                    <option key={value} value={value} />
                  ))}
                </datalist>
              </div>
            </section>

            <section className="fmAudio__section">
              <div className="fmAudio__rowHead">
                <p className="fmAudio__menuTitle">반복 구간</p>
                <label className="fmSwitch">
                  <input
                    type="checkbox"
                    checked={loop.on && loopReady}
                    disabled={!loopReady}
                    onChange={(e) => onLoopToggle(e.target.checked)}
                  />
                  <span>반복</span>
                </label>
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
                  <button
                    type="button"
                    className="fmIconBtn"
                    onClick={onLoopClear}
                    aria-label="반복 구간 지우기"
                    title="지우기"
                  >
                    <IoClose aria-hidden />
                  </button>
                ) : null}
              </div>
              <p className="fmAudio__menuHint">타임라인을 원하는 곳에 두고 시작·끝을 누르면 지금 위치로 찍혀요.</p>
            </section>

            <section className="fmAudio__section">
              <p className="fmAudio__menuTitle">재생 전 카운트</p>
              <div className="fmSeg" role="radiogroup" aria-label="재생 전 카운트">
                {COUNTDOWN_OPTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={countdownSec === value}
                    className={`fmSeg__btn${countdownSec === value ? " fmSeg__btn--on" : ""}`}
                    onClick={() => onCountdownSec(value)}
                  >
                    {value === 0 ? "끔" : `${value}초`}
                  </button>
                ))}
              </div>
            </section>

            <section className="fmAudio__section">
              <p className="fmAudio__menuTitle">음원</p>
              {listQuery.isPending ? (
                <p className="fmAudio__menuHint">불러오는 중…</p>
              ) : assets.length === 0 ? (
                <p className="fmAudio__menuHint">아직 올린 음원이 없어요.</p>
              ) : (
                <ul className="fmAudio__list">
                  {assets.map((asset) => (
                    <li key={asset._id}>
                      <button
                        type="button"
                        className={`fmAudio__item${asset._id === assetId ? " fmAudio__item--active" : ""}`}
                        disabled={!canEdit}
                        onClick={() => onChangeAsset(asset._id)}
                      >
                        {asset.title || asset.originalName}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {canEdit ? (
                <div className="fmAudio__menuFoot">
                  {storageReady ? (
                    <button
                      type="button"
                      className="fmBtn fmBtn--small"
                      disabled={uploading != null}
                      onClick={() => fileRef.current?.click()}
                    >
                      <IoCloudUploadOutline aria-hidden />
                      {uploading != null ? `올리는 중 ${Math.round(uploading * 100)}%` : "새 음원 올리기"}
                    </button>
                  ) : (
                    <p className="fmAudio__menuHint">음원 저장소가 아직 준비되지 않았어요.</p>
                  )}
                  {assetId ? (
                    <button type="button" className="fmBtn fmBtn--small" onClick={() => onChangeAsset(null)}>
                      <IoClose aria-hidden /> 연결 해제
                    </button>
                  ) : null}
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".mp3,.m4a,.aac,.wav,.ogg,.flac,audio/*"
                    hidden
                    onChange={handleFile}
                  />
                </div>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default AudioBar;
