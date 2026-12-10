import React, { useCallback, useEffect, useState } from "react";
import { IoArrowUndoOutline, IoBookmarkOutline, IoTimeOutline, IoTrashOutline } from "react-icons/io5";
import {
  createChoreographyBackup,
  deleteChoreographyBackup,
  fetchChoreographyBackups,
  restoreChoreographyBackup,
} from "../../../../api/choreographyApi";

const LABEL_MAX = 40;

function relativeTime(date) {
  const diff = Date.now() - new Date(date).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day}일 전`;
  return null;
}

function formatWhen(date) {
  const d = new Date(date);
  const abs = `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
  const rel = relativeTime(date);
  return rel ? `${rel} · ${abs}` : abs;
}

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
      setError(err.response?.data?.message ?? "백업 목록을 불러오지 못했어요.");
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
        await modal("먼저 저장을 마친 뒤에 다시 시도해 주세요.");
        return;
      }
      await createChoreographyBackup(choreoId, label.trim());
      setLabel("");
      await reload();
    } catch (err) {
      await modal(err.response?.data?.message ?? "버전을 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const restore = async (backup) => {
    if (busy) return;
    const name = backup.label || formatWhen(backup.createdAt);
    const ok = await modal(
      `'${name}' 시점으로 되돌릴까요?\n지금 모습은 자동 백업에 남아서 다시 돌아올 수 있어요.`,
      "confirm",
    );
    if (!ok) return;
    setBusy(true);
    try {
      if (!(await flushSave())) {
        await modal("먼저 저장을 마친 뒤에 다시 시도해 주세요.");
        return;
      }
      const choreo = await restoreChoreographyBackup(choreoId, backup._id, getVersion());
      onRestored(choreo);
      await reload();
    } catch (err) {
      await modal(
        err.response?.status === 409
          ? "다른 사람이 먼저 수정했어요. 최신 내용을 불러온 뒤 다시 시도해 주세요."
          : (err.response?.data?.message ?? "되돌리지 못했어요."),
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async (backup) => {
    const ok = await modal(`'${backup.label || formatWhen(backup.createdAt)}' 버전을 지울까요?`, "confirm");
    if (!ok) return;
    try {
      await deleteChoreographyBackup(choreoId, backup._id);
      await reload();
    } catch (err) {
      await modal(err.response?.data?.message ?? "지우지 못했어요.");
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
        <strong>{b.label || formatWhen(b.createdAt)}</strong>
        <span>
          {b.label ? `${formatWhen(b.createdAt)} · ` : ""}
          대형 {b.formationCount} · 인원 {b.dancerCount}
          {b.createdByName ? ` · ${b.createdByName}` : ""}
        </span>
      </div>
      {canEdit ? (
        <div className="fmBackup__actions">
          <button
            type="button"
            className="fmBackup__restore"
            disabled={busy}
            onClick={() => void restore(b)}
            title="이 시점으로 되돌리기"
          >
            <IoArrowUndoOutline aria-hidden /> 되돌리기
          </button>
          {b.kind === "manual" ? (
            <button
              type="button"
              className="fmBackup__remove"
              disabled={busy}
              onClick={() => void remove(b)}
              aria-label="이 버전 지우기"
              title="지우기"
            >
              <IoTrashOutline aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );

  return (
    <section className="fmPanel fmBackup" aria-label="백업">
      {canEdit ? (
        <div className="fmBackup__card">
          <strong className="fmBackup__title">지금 버전 저장</strong>
          <p className="fmBackup__hint">이름을 붙여 두면 지울 때까지 보관돼요.</p>
          <div className="fmBackup__save">
            <input
              className="fmBackup__input"
              value={label}
              maxLength={LABEL_MAX}
              placeholder="예: 1절 완성, 공연 전 최종"
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void saveVersion()}
              aria-label="버전 이름"
            />
            <button type="button" className="fmBackup__saveBtn" disabled={busy} onClick={() => void saveVersion()}>
              저장
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p className="fmBackup__hint">{error}</p> : null}
      {backups == null && !error ? <p className="fmBackup__hint">불러오는 중…</p> : null}

      {backups ? (
        <>
          <div className="fmBackup__group">
            <p className="fmBackup__groupTitle">저장한 버전 {manual.length > 0 ? manual.length : ""}</p>
            {manual.length === 0 ? (
              <p className="fmBackup__hint">아직 저장한 버전이 없어요.</p>
            ) : (
              <ul className="fmBackup__list">{manual.map(row)}</ul>
            )}
          </div>
          <div className="fmBackup__group">
            <p className="fmBackup__groupTitle">자동 백업</p>
            <p className="fmBackup__hint">편집하면 10분에 한 번 바뀌기 전 모습을 남겨요. 최근 10개까지.</p>
            {auto.length === 0 ? (
              <p className="fmBackup__hint">아직 자동 백업이 없어요.</p>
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
