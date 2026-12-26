import React, { useCallback, useEffect, useState } from "react";
import { IoArrowUndoOutline, IoBookmarkOutline, IoTimeOutline, IoTrashOutline } from "react-icons/io5";
import {
  createChoreographyBackup,
  deleteChoreographyBackup,
  fetchChoreographyBackups,
  restoreChoreographyBackup,
} from "../../../../../api/choreographyApi";
import { backupName, formatWhen } from "../model/backups";
import { t } from "../model/i18n";

const LABEL_MAX = 40;

/**
 * 백업: 지금 버전 저장(이름 붙여 보관) · 자동 백업(10분마다, 최근 10개) · 되돌리기.
 * 되돌리기 전에 지금 모습도 자동 백업으로 남으니 되돌린 것도 다시 되돌릴 수 있다.
 */
const BackupPanel = ({ choreoId, canEdit, modal, flushSave, getVersion, onRestored }) => {
  const [backups, setBackups] = useState(null);
  const [error, setError] = useState(null);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      setBackups(await fetchChoreographyBackups(choreoId));
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message ?? t("백업 목록을 불러오지 못했어요."));
    }
  }, [choreoId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const saveVersion = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // 아직 서버에 안 간 변경이 있으면 먼저 저장해야 지금 모습이 남는다
      if (!(await flushSave())) {
        await modal(t("먼저 저장을 마친 뒤에 다시 시도해 주세요."));
        return;
      }
      await createChoreographyBackup(choreoId, label.trim());
      setLabel("");
      await reload();
    } catch (err) {
      await modal(err.response?.data?.message ?? t("버전을 저장하지 못했어요."));
    } finally {
      setBusy(false);
    }
  };

  const restore = async (backup) => {
    if (busy) return;
    const question = t("'{name}' 시점으로 되돌릴까요?", { name: backupName(backup) });
    const ok = await modal(`${question}\n${t("지금 모습은 자동 백업에 남아요.")}`, "confirm");
    if (!ok) return;
    setBusy(true);
    try {
      if (!(await flushSave())) {
        await modal(t("먼저 저장을 마친 뒤에 다시 시도해 주세요."));
        return;
      }
      const choreo = await restoreChoreographyBackup(choreoId, backup._id, getVersion());
      onRestored(choreo);
      await reload();
    } catch (err) {
      await modal(
        err.response?.status === 409
          ? t("다른 사람이 먼저 수정했어요. 최신 내용을 불러온 뒤 다시 시도해 주세요.")
          : (err.response?.data?.message ?? t("되돌리지 못했어요.")),
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async (backup) => {
    const ok = await modal(t("'{name}' 버전을 지울까요?", { name: backupName(backup) }), "confirm");
    if (!ok) return;
    try {
      await deleteChoreographyBackup(choreoId, backup._id);
      await reload();
    } catch (err) {
      await modal(err.response?.data?.message ?? t("지우지 못했어요."));
    }
  };

  const manual = (backups ?? []).filter((b) => b.kind === "manual");
  const auto = (backups ?? []).filter((b) => b.kind === "auto");

  const row = (b) => (
    <li key={b._id} className="fmBackup__row">
      <span className="fmBackup__icon" aria-hidden>
        {b.kind === "manual" ? <IoBookmarkOutline /> : <IoTimeOutline />}
      </span>
      <div className="fmBackup__text">
        <strong>{backupName(b)}</strong>
        <span>
          {[
            b.label ? formatWhen(b.createdAt) : "",
            t("대형 {n}#수", { n: b.formationCount }),
            t("인원 {n}", { n: b.dancerCount }),
            b.createdByName,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
      {canEdit ? (
        <div className="fmBackup__actions">
          <button
            type="button"
            className="fmBackup__restore"
            disabled={busy}
            onClick={() => void restore(b)}
            title={t("이 시점으로 되돌리기")}
          >
            <IoArrowUndoOutline aria-hidden /> {t("되돌리기#백업")}
          </button>
          {b.kind === "manual" ? (
            <button
              type="button"
              className="fmBackup__remove"
              disabled={busy}
              onClick={() => void remove(b)}
              aria-label={t("이 버전 지우기")}
              title={t("지우기")}
            >
              <IoTrashOutline aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );

  return (
    <section className="fmPanel fmBackup" aria-label={t("백업")}>
      {canEdit ? (
        <div className="fmBackup__card">
          <strong className="fmBackup__title">{t("지금 버전 저장")}</strong>
          <div className="fmBackup__save">
            <input
              className="fmBackup__input"
              value={label}
              maxLength={LABEL_MAX}
              placeholder={t("예: 1절 완성")}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void saveVersion()}
              aria-label={t("버전 이름")}
            />
            <button type="button" className="fmBackup__saveBtn" disabled={busy} onClick={() => void saveVersion()}>
              {t("저장")}
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p className="fmBackup__hint">{error}</p> : null}
      {backups == null && !error ? <p className="fmBackup__hint">{t("불러오는 중…")}</p> : null}

      {backups ? (
        <>
          <div className="fmBackup__group">
            <p className="fmBackup__groupTitle">
              {t("저장한 버전")} {manual.length > 0 ? manual.length : ""}
            </p>
            {manual.length === 0 ? (
              <p className="fmBackup__hint">{t("저장한 버전 없음")}</p>
            ) : (
              <ul className="fmBackup__list">{manual.map(row)}</ul>
            )}
          </div>
          <div className="fmBackup__group">
            <p className="fmBackup__groupTitle">{t("자동 백업")}</p>
            <p className="fmBackup__hint">{t("10분마다 · 최근 10개")}</p>
            {auto.length === 0 ? (
              <p className="fmBackup__hint">{t("자동 백업 없음")}</p>
            ) : (
              <ul className="fmBackup__list">{auto.map(row)}</ul>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
};

export default BackupPanel;
