import React, { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IoClose, IoCloudUploadOutline, IoMusicalNotes, IoPause, IoPlay } from "react-icons/io5";
import { fetchTeamAudios, uploadTeamAudio } from "../../../../api/assetsApi";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { formatTime } from "./formationModel";

const audioListKey = (teamId) => [...clubKeys.team(teamId), "audios"];

/** 재생 · 시간 · 음원 연결 */
const AudioBar = ({
  teamId,
  canEdit,
  assetId,
  audioStatus,
  playing,
  onTogglePlay,
  timeMs,
  durationMs,
  onChangeAsset,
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
      setOpen(false);
    } catch (error) {
      await modal(error.response?.data?.message ?? "음원을 올리지 못했어요.");
    } finally {
      setUploading(null);
    }
  };

  const statusText =
    audioStatus === "loading" ? "불러오는 중…" : audioStatus === "error" ? "음원을 불러오지 못했어요" : null;

  return (
    <div className="fmAudio">
      <button
        type="button"
        className="fmAudio__play"
        onClick={onTogglePlay}
        aria-label={playing ? "일시정지" : "재생"}
        title={playing ? "일시정지 (Space)" : "재생 (Space)"}
      >
        {playing ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
      </button>
      <span className="fmAudio__time">
        {formatTime(timeMs)} <span>/ {formatTime(durationMs)}</span>
      </span>

      <div className="fmAudio__pick" ref={boxRef}>
        <button
          type="button"
          className={`fmAudio__track${assetId ? " fmAudio__track--on" : ""}`}
          onClick={() => setOpen((v) => !v)}
          disabled={!canEdit && !assetId}
          aria-expanded={open}
        >
          <IoMusicalNotes aria-hidden />
          <span className="fmAudio__trackName">
            {statusText ?? currentLabel ?? (canEdit ? "음원 연결" : "음원 없음")}
          </span>
        </button>

        {open ? (
          <div className="fmAudio__menu" role="dialog" aria-label="음원 고르기">
            <p className="fmAudio__menuTitle">팀 음원</p>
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
                      onClick={() => {
                        onChangeAsset(asset._id);
                        setOpen(false);
                      }}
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
                  <button
                    type="button"
                    className="fmBtn fmBtn--small"
                    onClick={() => {
                      onChangeAsset(null);
                      setOpen(false);
                    }}
                  >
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
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default AudioBar;
