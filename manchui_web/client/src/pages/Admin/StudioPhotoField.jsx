import { useRef } from "react";
import { IoImageOutline } from "react-icons/io5";
import { shrinkPhoto } from "../../utils/shrinkPhoto";

/**
 * 사진 칸 (지점 · 방이 같이 쓴다). 고르면 바로 저장된다.
 * own: 자기 사진이 있는지. 없으면 src 는 대신 보여 주는 지점 사진일 수 있다
 */
export default function StudioPhotoField({ src, own, hint, modal, onUpload, onRemove }) {
  const fileRef = useRef(null);

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // 같은 사진을 다시 골라도 동작하게
    if (!file) return;
    let blob;
    try {
      blob = await shrinkPhoto(file);
    } catch (err) {
      await modal(err.message);
      return;
    }
    await onUpload(blob);
  };

  const remove = async () => {
    if (await modal("사진을 지울까요?", "confirm")) await onRemove();
  };

  return (
    <div className="studioDetail__photo">
      <div className="studioPhoto">{src ? <img src={src} alt="" /> : <IoImageOutline aria-hidden />}</div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => void pick(event)} />
      <div className="studioDetail__photoActions">
        <button type="button" className="aPlace__copy" onClick={() => fileRef.current?.click()}>
          {own ? "사진 바꾸기" : "사진 넣기"}
        </button>
        {own ? (
          <button type="button" className="aPlace__textBtn" onClick={() => void remove()}>
            지우기
          </button>
        ) : null}
      </div>
      {hint ? <small className="studioDetail__hint">{hint}</small> : null}
    </div>
  );
}
