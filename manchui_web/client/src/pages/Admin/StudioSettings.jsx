import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IoAdd, IoImageOutline } from "react-icons/io5";
import { addPresetStudios, fetchStudios, saveStudio, saveStudioRoom, studioPhotoSrc } from "../../api/studioApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { rateLabel } from "../../utils/roomRate";
import { adminPracticesQuery } from "./adminPractices";
import StudioDetail from "./StudioDetail";
import StudioRoomDetail from "./StudioRoomDetail";
import "./StudioSettings.css";

const errorText = (err, fallback) => err.response?.data?.message || fallback;

/** 추천 인원: "추천 5~8명" · "추천 10명부터" · "추천 4명까지" · 없으면 null */
const recommendLabel = ({ recommendFrom: from, recommendTo: to }) => {
  if (from && to) return `추천 ${from === to ? from : `${from}~${to}`}명`;
  if (from) return `추천 ${from}명부터`;
  return to ? `추천 ${to}명까지` : null;
};

function RoomTile({ studio, room, onOpen }) {
  const photo = studioPhotoSrc({ _id: studio._id, photoVersion: room.photoVersion || studio.photoVersion });
  const shoes = room.indoorShoes ?? studio.indoorShoes;
  const facts = [
    room.capacity ? `${room.capacity}명` : null,
    recommendLabel(room),
    rateLabel(room),
    shoes ? `실내화 ${shoes === "yes" ? "있음" : "없음"}` : null,
  ].filter(Boolean);
  return (
    <button type="button" className="studioTile" onClick={onOpen}>
      <span className="studioPhoto">
        {photo ? <img src={photo} alt="" loading="lazy" /> : <IoImageOutline aria-hidden />}
      </span>
      <strong>{room.name}</strong>
      {facts.length > 0 ? <small>{facts.join(" · ")}</small> : null}
    </button>
  );
}

/** 지점 하나: 켜 둔 방 갤러리 + 접어 둔 꺼진 방 */
function StudioSection({ studio, busy, onOpenStudio, onOpenRoom, onTurnOn }) {
  const on = studio.rooms.filter((room) => room.enabled);
  const off = studio.rooms.filter((room) => !room.enabled);
  return (
    <section className="studioSection" aria-label={studio.name}>
      <div className="studioSection__head">
        <h2>{studio.name}</h2>
        <button type="button" className="aPlace__copy" onClick={onOpenStudio}>
          지점 정보
        </button>
      </div>
      {on.length > 0 ? (
        <ul className="studioGallery">
          {on.map((room) => (
            <li key={room.key}>
              <RoomTile studio={studio} room={room} onOpen={() => onOpenRoom(room.key)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="studioSection__empty">
          {off.length > 0 ? "켜 둔 방이 없어요." : "지점 정보에서 방을 추가해 주세요."}
        </p>
      )}
      {off.length > 0 ? (
        <details className="studioSection__off">
          <summary>꺼 둔 방 {off.length}개</summary>
          <div>
            {off.map((room) => (
              <button
                key={room.key}
                type="button"
                className="aPlace__copy"
                disabled={busy}
                onClick={() => onTurnOn(room)}
                aria-label={`${room.name} 켜기`}
              >
                <IoAdd aria-hidden /> {room.name}
                {room.note ? <small>{room.note}</small> : null}
              </button>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

/** 연습실 갤러리: 켜 둔 방만 보인다. 방을 누르면 그 방의 사진 · 정보를 고친다 */
export default function StudioSettings({ showToast }) {
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [studios, setStudios] = useState(null);
  const [presets, setPresets] = useState([]);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  /** 추가 요청이 가는 중 (연타로 같은 연습실이 여러 번 생기지 않게) */
  const [adding, setAdding] = useState(false);
  /** 고치는 중인 곳: { studioId, roomKey(없으면 지점 정보) } */
  const [open, setOpen] = useState(null);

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
      setOpen({ studioId: saved._id });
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

  const replace = (saved) => {
    setStudios((prev) => prev.map((item) => (item._id === saved._id ? saved : item)));
    // 기록 탭의 금액이 바뀐 요금으로 다시 계산되게
    void queryClient.invalidateQueries({ queryKey: adminPracticesQuery.queryKey });
  };
  const turnOn = async (studio, room) => {
    if (adding) return;
    setAdding(true);
    try {
      replace(await saveStudioRoom(studio._id, room.key, { enabled: true }));
      showToast(`${room.name}을(를) 켰어요`);
    } catch (err) {
      await modal(errorText(err, "켜지 못했습니다."));
    } finally {
      setAdding(false);
    }
  };

  const opened = studios.find((studio) => studio._id === open?.studioId);
  const openedRoom = open?.roomKey ? opened?.rooms.find((room) => room.key === open.roomKey) : null;

  if (openedRoom) {
    return (
      <StudioRoomDetail
        key={openedRoom.key}
        studio={opened}
        room={openedRoom}
        showToast={showToast}
        onBack={() => setOpen(null)}
        onSaved={replace}
      />
    );
  }
  if (opened && !open.roomKey) {
    return (
      <StudioDetail
        key={opened._id}
        studio={opened}
        showToast={showToast}
        onBack={() => setOpen(null)}
        onSaved={replace}
        onDeleted={(id) => {
          setOpen(null);
          setStudios((prev) => prev.filter((item) => item._id !== id));
        }}
      />
    );
  }

  return (
    <div className="studioList">
      {studios.map((studio) => (
        <StudioSection
          key={studio._id}
          studio={studio}
          busy={adding}
          onOpenStudio={() => setOpen({ studioId: studio._id })}
          onOpenRoom={(roomKey) => setOpen({ studioId: studio._id, roomKey })}
          onTurnOn={(room) => void turnOn(studio, room)}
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
