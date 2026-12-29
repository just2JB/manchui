import React, { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IoClose, IoCloudUploadOutline, IoDownloadOutline, IoTrashOutline } from "react-icons/io5";
import { deleteTeamAudio, uploadTeamAudio } from "../../../../../api/assetsApi";
import { useManchuiModal } from "../../../../../hooks/ManchuiModal";
import { OptionCard, OptionSheet } from "../ui/OptionTiles";
import PlaybackSettings from "./PlaybackSettings";
import useChoreoAudios, { audioListKey } from "./useChoreoAudios";
import { t } from "../model/i18n";

/**
 * 재생 설정 창: 재생 옵션(배속 · 구간 반복 · 시작 카운트 · 박자 카운트) + 음원. 편집 · 재생 모드가 같이 쓴다.
 * 재생 옵션은 연습용이라 보기 전용 팀원도 쓸 수 있고, 음원 바꾸기만 편집 권한이 필요하다.
 * open: null 이면 닫힘 (닫아도 올리는 중 표시는 이어진다), { anchor } 면 열림 (anchor: PC 에서 띄울 버튼 위치)
 * settings: PlaybackSettings 에 넘길 값
 */
const PlaybackSheet = ({
  open,
  onClose,
  choreoId,
  canEdit,
  assetId,
  onChangeAsset,
  onAssetDeleted,
  onDownload,
  settings,
}) => {
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const { assets, storageReady, isPending } = useChoreoAudios(choreoId);
  const [uploading, setUploading] = useState(null); // 0~1
  const fileRef = useRef(null);

  // 음원 지우기 (이 대형 편집 권한). 지우면 대형만 재생된다
  const [deleting, setDeleting] = useState(null);
  const handleDelete = async (asset) => {
    if (deleting) return;
    const name = asset.title || asset.originalName;
    const ok = await modal(t("'{name}' 음원을 지울까요?", { name }), "confirm");
    if (!ok) return;
    setDeleting(asset._id);
    try {
      await deleteTeamAudio(asset._id);
      if (canEdit) onAssetDeleted(asset._id);
      await queryClient.invalidateQueries({ queryKey: audioListKey(choreoId) });
    } catch (error) {
      await modal(error.response?.data?.message ?? t("음원을 지우지 못했어요."));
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
        choreographyId: choreoId,
        file,
        title: file.name.replace(/\.[^.]+$/, ""),
        onProgress: setUploading,
      });
      await queryClient.invalidateQueries({ queryKey: audioListKey(choreoId) });
      onChangeAsset(asset._id);
    } catch (error) {
      await modal(error.response?.data?.message ?? t("음원을 올리지 못했어요."));
    } finally {
      setUploading(null);
    }
  };

  if (!open) return null;
  return (
    <OptionSheet title={t("재생 설정")} onClose={onClose} anchor={open.anchor}>
      <PlaybackSettings {...settings} />

      <OptionCard title={t("음원")} className="fmAudioCard" spot="load-audio">
        {isPending ? (
          <p className="fmAudio__menuHint">{t("불러오는 중…")}</p>
        ) : assets.length === 0 ? (
          <p className="fmAudio__menuHint">{t("올린 음원 없음")}</p>
        ) : (
          <ul className="fmAudio__list">
            {assets.map((asset) => {
              const name = asset.title || asset.originalName;
              return (
                <li key={asset._id} className="fmAudio__row">
                  <button
                    type="button"
                    className={`fmAudio__item${asset._id === assetId ? " fmAudio__item--active" : ""}`}
                    disabled={!canEdit}
                    onClick={() => onChangeAsset(asset._id)}
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    className="fmIconBtn fmAudio__download"
                    onClick={() => onDownload(asset._id)}
                    aria-label={t("{name} 내려받기", { name })}
                    title={t("내려받기")}
                  >
                    <IoDownloadOutline aria-hidden />
                  </button>
                  {asset.canDelete ? (
                    <button
                      type="button"
                      className="fmIconBtn fmAudio__download"
                      onClick={() => void handleDelete(asset)}
                      disabled={deleting != null}
                      aria-label={t("{name} 지우기", { name })}
                      title={t("지우기")}
                    >
                      {deleting === asset._id ? "…" : <IoTrashOutline aria-hidden />}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {canEdit ? (
          <div className="fmAudio__menuFoot">
            {storageReady ? (
              <button
                type="button"
                className={`fmBtn fmBtn--small${assetId ? "" : " fmBtn--primary"}`}
                disabled={uploading != null}
                onClick={() => fileRef.current?.click()}
              >
                <IoCloudUploadOutline aria-hidden />
                {uploading != null ? t("올리는 중 {n}%", { n: Math.round(uploading * 100) }) : t("새 음원 올리기")}
              </button>
            ) : (
              <p className="fmAudio__menuHint">{t("음원 저장소가 아직 준비되지 않았어요.")}</p>
            )}
            {assetId ? (
              <button type="button" className="fmBtn fmBtn--small" onClick={() => onChangeAsset(null)}>
                <IoClose aria-hidden /> {t("연결 해제")}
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
  );
};

export default PlaybackSheet;
