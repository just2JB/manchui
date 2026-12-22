import { useEffect, useState } from "react";
import { IoAdd, IoTrashOutline } from "react-icons/io5";
import { addPresetStudios, deleteStudio, fetchStudios, saveStudio, syncStudio } from "../../api/studioApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import "./RoomFinder.css";

const errorText = (err, fallback) => err.response?.data?.message || fallback;
const emptyRoom = () => ({ name: "", bizItemId: null, capacity: null, hourlyRate: 0, note: "", enabled: true });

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
          aria-label={`${label} 추천에 쓰기`}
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
      <td>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={room.capacity ?? ""}
          onChange={(event) => set({ capacity: Math.max(0, Number(event.target.value)) || null })}
          aria-label={`${label} 정원`}
        />
      </td>
      <td>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1000}
          value={room.hourlyRate || ""}
          onChange={(event) => set({ hourlyRate: Math.max(0, Number(event.target.value)) || 0 })}
          aria-label={`${label} 시간당 요금`}
        />
      </td>
      <td>
        <input
          type="text"
          value={room.note}
          maxLength={60}
          onChange={(event) => set({ note: event.target.value })}
          aria-label={`${label} 메모`}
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

function StudioCard({ studio, onSaved, onDeleted, showToast }) {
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
      apply(await saveStudio(draft));
      showToast("저장했어요");
    }, "저장하지 못했습니다.");

  /** 고친 내용이 있으면 먼저 저장하고 방 목록을 받는다 */
  const sync = () =>
    run(async () => {
      const saved = dirty ? await saveStudio(draft) : studio;
      if (dirty) apply(saved);
      const { studio: synced, found } = await syncStudio(saved._id);
      apply(synced);
      showToast(`네이버에서 방 ${found}개를 불러왔어요`);
    }, "방 목록을 불러오지 못했습니다.");

  const remove = async () => {
    if (!(await modal(`'${studio.name}'을(를) 지울까요?`, "confirm"))) return;
    await run(async () => {
      await deleteStudio(studio._id);
      onDeleted(studio._id);
    }, "지우지 못했습니다.");
  };

  return (
    <fieldset className="studioCard" aria-label={studio.name} disabled={busy}>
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
      </div>

      {draft.rooms.length > 0 ? (
        <div className="aRecord__tableWrap">
          <table className="aRecord__table studioCard__table">
            <thead>
              <tr>
                <th scope="col">추천</th>
                <th scope="col">방</th>
                <th scope="col">정원</th>
                <th scope="col">시간당 요금</th>
                <th scope="col">메모</th>
                {naverLinked ? <th scope="col">네이버</th> : null}
                <th scope="col" aria-label="빼기" />
              </tr>
            </thead>
            <tbody>
              {draft.rooms.map((room, index) => (
                <RoomFields
                  key={room.bizItemId ?? `row-${index}`}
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
          연습실 지우기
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

/** 빈 방 찾기에 쓸 연습실과 방 관리 */
export default function StudioSettings({ showToast }) {
  const modal = useManchuiModal();
  const [studios, setStudios] = useState(null);
  const [presets, setPresets] = useState([]);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  /** 추가 요청이 가는 중 (연타로 같은 연습실이 여러 번 생기지 않게) */
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchStudios()
      .then((data) => {
        if (!alive) return;
        setStudios(data.studios);
        setPresets(data.presets ?? []);
      })
      .catch((err) => alive && setError(errorText(err, "연습실을 불러오지 못했습니다.")));
    return () => {
      alive = false;
    };
  }, []);

  const add = async (event) => {
    event.preventDefault();
    if (!name.trim() || adding) return;
    setAdding(true);
    try {
      const saved = await saveStudio({ name: name.trim(), rooms: [] });
      setStudios((prev) => [...prev, saved]);
      setName("");
    } catch (err) {
      await modal(errorText(err, "추가하지 못했습니다."));
    } finally {
      setAdding(false);
    }
  };

  const addPresets = async () => {
    if (adding) return;
    setAdding(true);
    try {
      setStudios(await addPresetStudios());
    } catch (err) {
      await modal(errorText(err, "추가하지 못했습니다."));
    } finally {
      setAdding(false);
    }
  };

  if (error) return <p className="aPlace__status aPlace__status--error">{error}</p>;
  if (!studios) return <p className="aPlace__status">불러오는 중…</p>;
  const missingPresets = presets.filter((preset) => !studios.some((studio) => studio.name === preset));

  return (
    <div className="studioList">
      {studios.map((studio) => (
        <StudioCard
          key={studio._id}
          studio={studio}
          showToast={showToast}
          onSaved={(saved) => setStudios((prev) => prev.map((item) => (item._id === saved._id ? saved : item)))}
          onDeleted={(id) => setStudios((prev) => prev.filter((item) => item._id !== id))}
        />
      ))}
      <form className="studioList__add" onSubmit={add}>
        <input
          type="text"
          className="aPlace__input"
          value={name}
          maxLength={40}
          placeholder="연습실 이름"
          onChange={(event) => setName(event.target.value)}
          aria-label="새 연습실 이름"
        />
        <button type="submit" className="aPlace__apply" disabled={!name.trim() || adding}>
          <IoAdd aria-hidden /> 연습실 추가
        </button>
        {missingPresets.length > 0 ? (
          <button type="button" className="aPlace__copy" disabled={adding} onClick={() => void addPresets()}>
            {missingPresets.join(" · ")} 넣기
          </button>
        ) : null}
      </form>
    </div>
  );
}
