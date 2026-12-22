import { useState } from "react";
import { IoChevronBack, IoLockClosedOutline, IoTrashOutline } from "react-icons/io5";
import {
  deleteStudio,
  deleteStudioPhoto,
  saveStudio,
  studioPhotoSrc,
  syncStudio,
  uploadStudioPhoto,
} from "../../api/studioApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import StudioPhotoField from "./StudioPhotoField";
import "./StudioSettings.css";

const errorText = (err, fallback) => err.response?.data?.message || fallback;
const SHOES = [
  [null, "모름"],
  ["yes", "있음"],
  ["no", "없음"],
];
/** 문자 예약을 고르면 먼저 채워 두는 양식. "이젠 중앙" → "… 중앙 {방} …" */
const defaultBookingText = (shortName) =>
  `{날짜} {시간} ${shortName.trim().split(/\s+/).at(-1)} {방} {인원}명`;
const emptyRoom = () => ({ name: "", enabled: true });
/** 방의 사진 · 정원 · 비밀번호 …는 방 화면에서 고친다. 여기서 보내지 않은 칸은 저장된 값이 그대로 남는다 */
const toPayload = (draft) => ({
  ...draft,
  rooms: draft.rooms.map(({ key, name, enabled }) => ({ key, name, enabled })),
});

function RoomFields({ room, index, linked, onChange, onRemove }) {
  const set = (patch) => onChange({ ...room, ...patch });
  const label = room.name || `${index + 1}번째 방`;
  return (
    <tr data-off={!room.enabled || undefined}>
      <td>
        <input
          type="checkbox"
          checked={room.enabled}
          onChange={(event) => set({ enabled: event.target.checked })}
          aria-label={`${label} 쓰기`}
        />
      </td>
      <td>
        <input
          type="text"
          value={room.name}
          maxLength={40}
          onChange={(event) => set({ name: event.target.value })}
          aria-label={`${index + 1}번째 방 이름`}
        />
      </td>
      {linked ? <td className="studioCard__link">{room.bizItemId ? "연결됨" : "없음"}</td> : null}
      <td>
        <button type="button" className="studioCard__icon" onClick={onRemove} aria-label={`${label} 빼기`}>
          <IoTrashOutline aria-hidden />
        </button>
      </td>
    </tr>
  );
}

/** 지점 정보: 방들이 함께 쓰는 예약 방법 · 위치 · 비밀번호, 그리고 어떤 방을 쓸지 */
export default function StudioDetail({ studio, onSaved, onDeleted, onBack, showToast }) {
  const modal = useManchuiModal();
  const [draft, setDraft] = useState(studio);
  const [busy, setBusy] = useState(false);
  const dirty = draft !== studio;
  const kakao = /pf\.kakao\.com/i.test(draft.bookingUrl);
  const naverLinked = studio.source === "naver";
  const set = (patch) => setDraft((prev) => ({ ...prev, ...patch }));
  const setRoom = (index, room) =>
    set({ rooms: draft.rooms.map((item, i) => (i === index ? room : item)) });

  const apply = (saved) => {
    setDraft(saved);
    onSaved(saved);
  };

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
      apply(await saveStudio(toPayload(draft)));
      showToast("저장했어요");
    }, "저장하지 못했습니다.");

  /** 고친 내용이 있으면 먼저 저장하고 방 목록을 받는다 */
  const sync = () =>
    run(async () => {
      const saved = dirty ? await saveStudio(toPayload(draft)) : studio;
      if (dirty) apply(saved);
      const { studio: synced, found } = await syncStudio(saved._id);
      apply(synced);
      showToast(`네이버에서 방 ${found}개를 불러왔어요`);
    }, "방 목록을 불러오지 못했습니다.");

  /** 사진은 고르면 바로 저장된다. 고치던 다른 칸은 그대로 둔다 */
  const setPhoto = (photoVersion) => {
    const next = { ...studio, photoVersion };
    setDraft((prev) => (prev === studio ? next : { ...prev, photoVersion }));
    onSaved(next);
  };

  const back = async () => {
    if (dirty && !(await modal("저장하지 않은 내용이 있어요. 나갈까요?", "confirm"))) return;
    onBack();
  };

  const remove = async () => {
    if (!(await modal(`'${studio.name}'을(를) 지울까요?`, "confirm"))) return;
    await run(async () => {
      await deleteStudio(studio._id);
      onDeleted(studio._id);
    }, "지우지 못했습니다.");
  };

  return (
    <fieldset className="studioDetail" aria-label={studio.name} disabled={busy}>
      <div className="studioDetail__head">
        <button type="button" className="studioDetail__back" onClick={() => void back()} aria-label="연습실 목록으로">
          <IoChevronBack aria-hidden />
        </button>
        <h2>{studio.name}</h2>
      </div>

      <div className="studioDetail__top">
        <StudioPhotoField
          src={studioPhotoSrc(studio)}
          own={Boolean(studio.photoVersion)}
          hint="사진이 없는 방에 대신 보여요."
          modal={modal}
          onUpload={(blob) =>
            run(async () => setPhoto(await uploadStudioPhoto(studio._id, blob)), "사진을 올리지 못했습니다.")
          }
          onRemove={() =>
            run(async () => {
              await deleteStudioPhoto(studio._id);
              setPhoto(null);
            }, "사진을 지우지 못했습니다.")
          }
        />

      <div className="studioCard__fields">
        <label>
          이름
          <input type="text" value={draft.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label>
          짧은 이름
          <input
            type="text"
            value={draft.shortName}
            maxLength={20}
            onChange={(e) => set({ shortName: e.target.value })}
          />
        </label>
        <label className="studioCard__url">
          예약 확인 주소
          <input
            type="url"
            value={draft.bookingUrl}
            placeholder="네이버 예약 또는 카카오톡 채널 주소"
            onChange={(e) => set({ bookingUrl: e.target.value })}
          />
          {kakao ? <small>방 이름은 채널 소식의 스케줄 제목에 적힌 이름과 같아야 해요.</small> : null}
        </label>
        <div className="studioCard__field studioCard__url">
          예약 방법
          <div className="studioCard__choices studioCard__choices--two" role="group" aria-label="예약 방법">
            <button
              type="button"
              className="studioCard__choice"
              aria-pressed={!draft.bookingText}
              onClick={() => set({ bookingText: "" })}
            >
              예약 페이지
            </button>
            <button
              type="button"
              className="studioCard__choice"
              aria-pressed={Boolean(draft.bookingText)}
              onClick={() => draft.bookingText || set({ bookingText: defaultBookingText(draft.shortName) })}
            >
              문자
            </button>
          </div>
          {draft.bookingText ? (
            <>
              <textarea
                rows={2}
                value={draft.bookingText}
                maxLength={300}
                aria-label="예약 문자 양식"
                onChange={(e) => set({ bookingText: e.target.value })}
              />
              <small>{"{날짜} {시간} {방} {인원} 자리는 빈 방을 찾은 조건으로 채워져요."}</small>
            </>
          ) : null}
        </div>
        <label>
          위치
          <input type="text" value={draft.address} maxLength={100} onChange={(e) => set({ address: e.target.value })} />
        </label>
        <div className="studioCard__field" role="group" aria-label="실내화">
          실내화
          <div className="studioCard__choices">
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
          <label>
            지점 비밀번호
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
            지점 메모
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

      {draft.rooms.length > 0 ? (
        <div className="aRecord__tableWrap">
          <table className="aRecord__table studioCard__table">
            <thead>
              <tr>
                <th scope="col">쓰기</th>
                <th scope="col">방</th>
                {naverLinked ? <th scope="col">네이버</th> : null}
                <th scope="col" aria-label="빼기" />
              </tr>
            </thead>
            <tbody>
              {draft.rooms.map((room, index) => (
                <RoomFields
                  key={room.key ?? `row-${index}`}
                  room={room}
                  index={index}
                  linked={naverLinked}
                  onChange={(next) => setRoom(index, next)}
                  onRemove={() => set({ rooms: draft.rooms.filter((_, i) => i !== index) })}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="studioCard__foot">
        <button type="button" className="aPlace__textBtn" onClick={() => set({ rooms: [...draft.rooms, emptyRoom()] })}>
          방 추가
        </button>
        <button type="button" className="aPlace__textBtn" onClick={() => void remove()}>
          지점 지우기
        </button>
        <span className="studioCard__spacer" />
        {kakao ? null : (
          <button
            type="button"
            className="aPlace__copy"
            onClick={() => void sync()}
            disabled={!draft.bookingUrl.trim()}
          >
            네이버에서 방 불러오기
          </button>
        )}
        <button type="button" className="aPlace__apply" onClick={() => void save()} disabled={!dirty}>
          저장
        </button>
      </div>
    </fieldset>
  );
}
