import { useState } from "react";
import { IoChevronBack, IoLockClosedOutline } from "react-icons/io5";
import { deleteStudioPhoto, saveStudioRoom, studioPhotoSrc, uploadStudioPhoto } from "../../api/studioApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import RoomTierRows from "./RoomTierRows";
import StudioPhotoField from "./StudioPhotoField";
import "./StudioSettings.css";

const errorText = (err, fallback) => err.response?.data?.message || fallback;
const SHOES = [
  [null, "지점과 같음"],
  ["yes", "있음"],
  ["no", "없음"],
];

/** 방 하나의 사진 · 정보. 지점이 함께 쓰는 정보는 StudioDetail 에서 고친다 */
export default function StudioRoomDetail({ studio, room, onSaved, onBack, showToast }) {
  const modal = useManchuiModal();
  const [draft, setDraft] = useState(room);
  const [busy, setBusy] = useState(false);
  const dirty = draft !== room;
  const set = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const run = async (job, fallback) => {
    setBusy(true);
    try {
      await job();
    } catch (err) {
      await modal(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const { name, capacity, hourlyRate, tiers, basePeople, extraRate, partnerRate, recommendFrom, recommendTo, note, indoorShoes, password, adminMemo } = draft;
      const saved = await saveStudioRoom(studio._id, room.key, {
        name,
        capacity,
        hourlyRate,
        tiers,
        basePeople,
        extraRate,
        partnerRate,
        recommendFrom,
        recommendTo,
        note,
        indoorShoes,
        password,
        adminMemo,
      });
      setDraft(saved.rooms.find(({ key }) => key === room.key));
      onSaved(saved);
      showToast("저장했어요");
    }, "저장하지 못했습니다.");

  /** 고치던 다른 칸은 그대로 둔다 */
  const setPhoto = (photoVersion) => {
    const next = { ...room, photoVersion };
    setDraft((prev) => (prev === room ? next : { ...prev, photoVersion }));
    onSaved({ ...studio, rooms: studio.rooms.map((item) => (item.key === room.key ? next : item)) });
  };

  const leave = async (question) => !dirty || (await modal(question, "confirm"));

  const turnOff = async () => {
    if (!(await leave("저장하지 않은 내용이 있어요. 그대로 끌까요?"))) return;
    await run(async () => {
      const saved = await saveStudioRoom(studio._id, room.key, { enabled: false });
      showToast(`${room.name}을(를) 껐어요`);
      onBack();
      onSaved(saved);
    }, "끄지 못했습니다.");
  };

  return (
    <fieldset className="studioDetail" aria-label={`${studio.name} ${room.name}`} disabled={busy}>
      <div className="studioDetail__head">
        <button
          type="button"
          className="studioDetail__back"
          onClick={async () => {
            if (await leave("저장하지 않은 내용이 있어요. 나갈까요?")) onBack();
          }}
          aria-label="연습실 목록으로"
        >
          <IoChevronBack aria-hidden />
        </button>
        <h2>
          {room.name} <small>{studio.name}</small>
        </h2>
      </div>

      <div className="studioDetail__top">
        <StudioPhotoField
          src={studioPhotoSrc({ _id: studio._id, photoVersion: room.photoVersion || studio.photoVersion })}
          own={Boolean(room.photoVersion)}
          hint={!room.photoVersion && studio.photoVersion ? "지금은 지점 사진이 보여요." : ""}
          modal={modal}
          onUpload={(blob) =>
            run(async () => setPhoto(await uploadStudioPhoto(studio._id, blob, room.key)), "사진을 올리지 못했습니다.")
          }
          onRemove={() =>
            run(async () => {
              await deleteStudioPhoto(studio._id, room.key);
              setPhoto(null);
            }, "사진을 지우지 못했습니다.")
          }
        />

        <div className="studioCard__fields studioCard__fields--room">
          <label>
            방 이름
            <input type="text" value={draft.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label>
            정원
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.capacity ?? ""}
              onChange={(e) => set({ capacity: Math.max(0, Number(e.target.value)) || null })}
            />
          </label>
          <label>
            기본 요금 (시간당)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={1000}
              value={draft.hourlyRate || ""}
              onChange={(e) => set({ hourlyRate: Math.max(0, Number(e.target.value)) || 0 })}
            />
          </label>
          <div className="studioCard__field studioCard__url" role="group" aria-label="추천 인원">
            추천 인원 (이 인원으로 찾으면 맨 앞에 추천으로 나와요)
            <div className="studioTier">
              {[
                ["recommendFrom", "명부터", "추천 인원 시작"],
                ["recommendTo", "명까지", "추천 인원 끝"],
              ].map(([key, unit, label]) => (
                <span key={key} className="studioTier__rate">
                  <input
                    className="studioTier__people"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={draft[key] ?? ""}
                    onChange={(e) => set({ [key]: Math.max(0, Number(e.target.value)) || null })}
                    aria-label={label}
                  />
                  <span>{unit}</span>
                </span>
              ))}
            </div>
          </div>
          <RoomTierRows tiers={draft.tiers} onChange={(tiers) => set({ tiers })} />
          <div className="studioCard__field studioCard__url" role="group" aria-label="인원 추가 요금">
            인원 추가 요금 (있을 때만)
            <div className="studioTier">
              <span className="studioTier__rate">
                <input
                  className="studioTier__people"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={draft.basePeople ?? ""}
                  onChange={(e) => set({ basePeople: Math.max(0, Number(e.target.value)) || null })}
                  aria-label="기준 인원"
                />
                <span>명을 넘으면</span>
              </span>
              <span className="studioTier__rate">
                <span>1명마다 시간당</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  value={draft.extraRate || ""}
                  onChange={(e) => set({ extraRate: Math.max(0, Number(e.target.value)) || 0 })}
                  aria-label="추가 인원 1명의 시간당 요금"
                />
                <span>원</span>
              </span>
            </div>
          </div>
          <div className="studioCard__field studioCard__url" role="group" aria-label="제휴 가격">
            제휴 가격 (넣으면 위의 요금 대신 이 가격으로만 계산해요)
            <div className="studioTier">
              <span className="studioTier__rate">
                <span>시간당</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1000}
                  value={draft.partnerRate || ""}
                  onChange={(e) => set({ partnerRate: Math.max(0, Number(e.target.value)) || 0 })}
                  aria-label="시간당 제휴 가격"
                />
                <span>원</span>
              </span>
            </div>
          </div>
          {studio.source === "kakao" ? (
            <small className="studioCard__url">방 이름은 채널 소식의 스케줄 제목에 적힌 이름과 같아야 해요.</small>
          ) : null}
          <label className="studioCard__url">
            안내 (부원에게도 보여요)
            <input type="text" value={draft.note} maxLength={60} onChange={(e) => set({ note: e.target.value })} />
          </label>
          <div className="studioCard__field studioCard__url" role="group" aria-label="실내화">
            실내화
            <div className="studioCard__choices studioCard__choices--three">
              {SHOES.map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  className="studioCard__choice"
                  aria-pressed={draft.indoorShoes === value}
                  onClick={() => set({ indoorShoes: value })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="studioCard__private">
            <p>
              <IoLockClosedOutline aria-hidden /> 관리자만 볼 수 있어요
            </p>
            {studio.password || studio.adminMemo ? (
              <p className="studioCard__shared">
                {[studio.password && `지점 비밀번호: ${studio.password}`, studio.adminMemo && `지점 메모: ${studio.adminMemo}`]
                  .filter(Boolean)
                  .join("\n")}
              </p>
            ) : null}
            <label>
              방 비밀번호
              <textarea
                rows={2}
                value={draft.password}
                maxLength={200}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => set({ password: e.target.value })}
              />
            </label>
            <label>
              방 메모
              <textarea
                rows={2}
                value={draft.adminMemo}
                maxLength={500}
                onChange={(e) => set({ adminMemo: e.target.value })}
              />
            </label>
          </div>
        </div>
      </div>

      <div className="studioCard__foot">
        <button type="button" className="aPlace__textBtn" onClick={() => void turnOff()}>
          이 방 끄기
        </button>
        <span className="studioCard__spacer" />
        <button
          type="button"
          className="aPlace__apply"
          onClick={() => void save()}
          disabled={!dirty || !draft.name.trim()}
        >
          저장
        </button>
      </div>
    </fieldset>
  );
}
