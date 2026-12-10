import React, { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IoClose,
  IoCloudUploadOutline,
  IoDownloadOutline,
  IoMusicalNotes,
  IoOptionsOutline,
  IoPause,
  IoPlay,
  IoPlaySkipBack,
  IoRepeat,
  IoStopwatchOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { deleteTeamAudio, fetchTeamAudios, uploadTeamAudio } from "../../../../api/assetsApi";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { countInLabel, formatRate, formatTime } from "./formationModel";
import PlaybackSettings from "./PlaybackSettings";
import { LoopQuick, RateQuick } from "./QuickControls";
import VolumeControl from "./VolumeControl";
import { OptionCard, OptionSheet } from "./OptionTiles";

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
  waiting = false, // 재생 준비 중: 버튼에 도는 표시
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
  beat,
  volume,
  onVolume,
  onDownload,
  quick = false, // 넓은 화면: 배속 · 구간 반복을 재생 줄에 바로
}) => {
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(null); // 열려 있으면 버튼 위치 (DOMRect)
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

  const close = useCallback(() => setOpen(null), []);

  // 음원 지우기 (올린 사람 · 곡장·부곡장). 이 음원을 쓰던 대형은 대형만 재생된다
  const [deleting, setDeleting] = useState(null);
  const handleDelete = async (asset) => {
    if (deleting) return;
    const name = asset.title || asset.originalName;
    const ok = await modal(`'${name}' 음원을 지울까요?
이 음원을 쓰던 대형은 음원 없이 재생돼요.`, "confirm");
    if (!ok) return;
    setDeleting(asset._id);
    try {
      await deleteTeamAudio(asset._id);
      if (asset._id === assetId && canEdit) onChangeAsset(null);
      await queryClient.invalidateQueries({ queryKey: audioListKey(teamId) });
    } catch (error) {
      await modal(error.response?.data?.message ?? "음원을 지우지 못했어요.");
    } finally {
      setDeleting(null);
    }
  };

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
        {/* 재생 버튼이 가운데 오게 양쪽에 하나씩: 왼쪽 구간 반복, 오른쪽 배속 */}
        {quick ? (
          <LoopQuick loop={loop} onLoopPoint={onLoopPoint} onLoopToggle={onLoopToggle} onLoopClear={onLoopClear} />
        ) : null}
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
          className={`fmAudio__play${counting ? " fmAudio__play--counting" : ""}${waiting ? " fmPlay--waiting" : ""}`}
          onClick={onTogglePlay}
          aria-label={playing ? "일시정지" : counting ? "카운트 취소" : "재생"}
          title={playing ? "일시정지 (Space)" : counting ? "카운트 취소 (Space)" : "재생 (Space)"}
        >
          {playing || counting ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
        </button>
        {/* 재생 버튼이 정확히 가운데 오도록 처음으로 버튼만큼 비워 둔다 */}
        {onVolume ? (
          <VolumeControl volume={volume} onVolume={onVolume} className="fmAudio__rewind" />
        ) : (
          <span className="fmAudio__rewind fmAudio__spacer" aria-hidden="true" />
        )}
        {quick ? <RateQuick rate={rate} onRate={onRate} /> : null}
      </div>

      <div className="fmAudio__pick" ref={boxRef}>
        <button
          type="button"
          className={`fmAudio__track${assetId ? " fmAudio__track--on" : ""}`}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setOpen((v) => (v ? null : rect));
          }}
          aria-expanded={Boolean(open)}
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
            <span
              className="fmAudio__chip"
              aria-label={`${countInLabel(countdownSec, beat?.enabled && beat?.bpm && beat?.countInBeats ? "박" : "초")} 카운트`}
            >
              <IoStopwatchOutline aria-hidden />
              {countInLabel(countdownSec, "")}
            </span>
          ) : null}
          {/* 눌러서 배속·반복·카운트를 바꿀 수 있다는 표시 */}
          <span className="fmAudio__gear" aria-hidden="true">
            <IoOptionsOutline />
          </span>
        </button>

        {open ? (
          <OptionSheet title="재생 설정" onClose={close} anchor={open}>
            <PlaybackSettings
              rate={rate}
              onRate={onRate}
              loop={loop}
              onLoopPoint={onLoopPoint}
              onLoopToggle={onLoopToggle}
              onLoopClear={onLoopClear}
              countdownSec={countdownSec}
              onCountdownSec={onCountdownSec}
              beat={beat}
            />

            <OptionCard title="음원" className="fmAudioCard">
              {listQuery.isPending ? (
                <p className="fmAudio__menuHint">불러오는 중…</p>
              ) : assets.length === 0 ? (
                <p className="fmAudio__menuHint">아직 올린 음원이 없어요.</p>
              ) : (
                <ul className="fmAudio__list">
                  {assets.map((asset) => (
                    <li key={asset._id} className="fmAudio__row">
                      <button
                        type="button"
                        className={`fmAudio__item${asset._id === assetId ? " fmAudio__item--active" : ""}`}
                        disabled={!canEdit}
                        onClick={() => onChangeAsset(asset._id)}
                      >
                        {asset.title || asset.originalName}
                      </button>
                      {onDownload ? (
                        <button
                          type="button"
                          className="fmIconBtn fmAudio__download"
                          onClick={() => onDownload(asset._id)}
                          aria-label={`${asset.title || asset.originalName} 내려받기`}
                          title="내려받기"
                        >
                          <IoDownloadOutline aria-hidden />
                        </button>
                      ) : null}
                      {asset.canDelete ? (
                        <button
                          type="button"
                          className="fmIconBtn fmAudio__download"
                          onClick={() => void handleDelete(asset)}
                          disabled={deleting != null}
                          aria-label={`${asset.title || asset.originalName} 지우기`}
                          title="지우기"
                        >
                          {deleting === asset._id ? "…" : <IoTrashOutline aria-hidden />}
                        </button>
                      ) : null}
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
            </OptionCard>
          </OptionSheet>
        ) : null}
      </div>
    </div>
  );
};

export default AudioBar;
