import { useEffect, useState } from "react";
import { IoAdd, IoImageOutline } from "react-icons/io5";
import { addPresetStudios, fetchStudios, saveStudio, studioPhotoSrc } from "../../api/studioApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import StudioDetail from "./StudioDetail";
import "./StudioSettings.css";

const errorText = (err, fallback) => err.response?.data?.message || fallback;

function StudioTile({ studio, onOpen }) {
  const photo = studioPhotoSrc(studio);
  const facts = [
    `방 ${studio.rooms.length}개`,
    studio.indoorShoes ? `실내화 ${studio.indoorShoes === "yes" ? "있음" : "없음"}` : null,
    studio.bookingText ? "문자 예약" : studio.source ? null : "예약 주소 없음",
  ].filter(Boolean);
  return (
    <button type="button" className="studioTile" onClick={onOpen}>
      <span className="studioPhoto">
        {photo ? <img src={photo} alt="" loading="lazy" /> : <IoImageOutline aria-hidden />}
      </span>
      <strong>{studio.name}</strong>
      <small>{facts.join(" · ")}</small>
    </button>
  );
}

/** 연습실 갤러리. 누르면 사진 · 정보 · 방을 고친다 */
export default function StudioSettings({ showToast }) {
  const modal = useManchuiModal();
  const [studios, setStudios] = useState(null);
  const [presets, setPresets] = useState([]);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  /** 추가 요청이 가는 중 (연타로 같은 연습실이 여러 번 생기지 않게) */
  const [adding, setAdding] = useState(false);
  /** 열어 둔 연습실 */
  const [openId, setOpenId] = useState(null);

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
      setOpenId(saved._id);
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

  const opened = studios.find((studio) => studio._id === openId);

  if (opened) {
    return (
      <StudioDetail
        key={opened._id}
        studio={opened}
        showToast={showToast}
        onBack={() => setOpenId(null)}
        onSaved={(saved) => setStudios((prev) => prev.map((item) => (item._id === saved._id ? saved : item)))}
        onDeleted={(id) => {
          setOpenId(null);
          setStudios((prev) => prev.filter((item) => item._id !== id));
        }}
      />
    );
  }

  return (
    <div className="studioList">
      {studios.length > 0 ? (
        <ul className="studioGallery">
          {studios.map((studio) => (
            <li key={studio._id}>
              <StudioTile studio={studio} onOpen={() => setOpenId(studio._id)} />
            </li>
          ))}
        </ul>
      ) : null}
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
